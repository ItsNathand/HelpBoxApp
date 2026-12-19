use crate::{create_box_call, BoxCall};
use futures_util::StreamExt;
use gstreamer as gst;
use gstreamer::prelude::*;
use gstreamer_app as gst_app;
use gstreamer_video as gst_video;
use gtk::glib;
use gtk::prelude::*;
use gtk4 as gtk;
use livekit::{
    options::TrackPublishOptions,
    prelude::{LocalAudioTrack, LocalTrack},
    track::TrackSource,
    webrtc::{
        video_frame::{I420Buffer, VideoBuffer, VideoFrame, VideoRotation},
        video_source::{native::NativeVideoSource, RtcVideoSource, VideoResolution},
        video_stream::native::NativeVideoStream,
    },
    PlatformAudio, Room, RoomEvent, RoomOptions,
};
use reqwest::blocking::Client;
use std::{
    cell::RefCell,
    error::Error,
    rc::{Rc, Weak},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    thread,
    time::Duration,
};
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender};

enum UiEvent {
    Status(String),
    Finished(String),
}

#[derive(Default)]
struct VideoFrames {
    local: Option<UiFrame>,
    remote: Option<UiFrame>,
}

struct UiFrame {
    width: u32,
    height: u32,
    pixels: Vec<u8>,
}

enum CallCommand {
    End,
}

struct AppState {
    status: gtk::Label,
    call_button: gtk::Button,
    video_stage: gtk::Box,
    local_picture: gtk::Picture,
    remote_picture: gtk::Picture,
    command: RefCell<Option<UnboundedSender<CallCommand>>>,
    client: Client,
    api_url: String,
}

impl AppState {
    fn start(self: &Rc<Self>) {
        if let Some(command) = self.command.borrow().as_ref() {
            let _ = command.send(CallCommand::End);
            self.status.set_text("Ending call…");
            self.call_button.set_sensitive(false);
            return;
        }

        self.call_button.set_sensitive(false);
        self.status.set_text("Connecting…");
        self.video_stage.set_visible(true);
        self.local_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.remote_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        let (command_tx, command_rx) = tokio::sync::mpsc::unbounded_channel();
        let (event_tx, event_rx) = mpsc::channel();
        let frames = Arc::new(Mutex::new(VideoFrames::default()));
        *self.command.borrow_mut() = Some(command_tx);
        let client = self.client.clone();
        let api_url = self.api_url.clone();
        let call_frames = Arc::clone(&frames);

        thread::spawn(move || {
            let call = match create_box_call(&client, &api_url) {
                Ok(call) => call,
                Err(error) => {
                    let _ = event_tx.send(UiEvent::Finished(format!(
                        "Could not start a call: {error}"
                    )));
                    return;
                }
            };
            let runtime = match tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
            {
                Ok(runtime) => runtime,
                Err(error) => {
                    let _ = event_tx.send(UiEvent::Finished(format!(
                        "Could not start call services: {error}"
                    )));
                    return;
                }
            };
            runtime.block_on(run_call(call, command_rx, event_tx, call_frames));
        });

        let state: Weak<Self> = Rc::downgrade(self);
        glib::timeout_add_local(Duration::from_millis(100), move || {
            let Some(state) = state.upgrade() else {
                return glib::ControlFlow::Break;
            };
            while let Ok(event) = event_rx.try_recv() {
                match event {
                    UiEvent::Status(message) => state.status.set_text(&message),
                    UiEvent::Finished(message) => {
                        state.status.set_text(&message);
                        state.command.borrow_mut().take();
                        state.call_button.set_label("Call an agent");
                        state.call_button.set_sensitive(true);
                        state.video_stage.set_visible(false);
                        return glib::ControlFlow::Break;
                    }
                }
            }
            let (local_frame, remote_frame) = {
                let mut frames = frames.lock().expect("video frame mailbox poisoned");
                (frames.local.take(), frames.remote.take())
            };
            if let Some(frame) = local_frame {
                state
                    .local_picture
                    .set_paintable(Some(&texture(frame.width, frame.height, frame.pixels)));
            }
            if let Some(frame) = remote_frame {
                state
                    .remote_picture
                    .set_paintable(Some(&texture(frame.width, frame.height, frame.pixels)));
            }
            glib::ControlFlow::Continue
        });
        self.call_button.set_label("End call");
        self.call_button.set_sensitive(true);
    }
}

async fn run_call(
    call: BoxCall,
    mut commands: UnboundedReceiver<CallCommand>,
    events: mpsc::Sender<UiEvent>,
    frames: Arc<Mutex<VideoFrames>>,
) {
    let (room, mut room_events) =
        match Room::connect(&call.url, &call.token, RoomOptions::default()).await {
            Ok(connection) => connection,
            Err(error) => {
                let _ = events.send(UiEvent::Finished(format!("Could not connect: {error}")));
                return;
            }
        };

    let audio = match PlatformAudio::new() {
        Ok(audio) => audio,
        Err(error) => {
            let _ = room.close().await;
            let _ = events.send(UiEvent::Finished(format!(
                "Microphone or speaker unavailable: {error}"
            )));
            return;
        }
    };
    let microphone = LocalAudioTrack::create_audio_track("microphone", audio.rtc_source());
    if let Err(error) = room
        .local_participant()
        .publish_track(
            LocalTrack::Audio(microphone),
            TrackPublishOptions {
                source: TrackSource::Microphone,
                ..Default::default()
            },
        )
        .await
    {
        let _ = room.close().await;
        let _ = events.send(UiEvent::Finished(format!(
            "Could not start the microphone: {error}"
        )));
        return;
    }

    let video_source = NativeVideoSource::new(
        VideoResolution {
            width: 640,
            height: 480,
        },
        false,
    );
    let camera_track = livekit::prelude::LocalVideoTrack::create_video_track(
        "camera",
        RtcVideoSource::Native(video_source.clone()),
    );
    if let Err(error) = room
        .local_participant()
        .publish_track(
            LocalTrack::Video(camera_track),
            TrackPublishOptions {
                source: TrackSource::Camera,
                ..Default::default()
            },
        )
        .await
    {
        let _ = room.close().await;
        let _ = events.send(UiEvent::Finished(format!(
            "Could not start the camera: {error}"
        )));
        return;
    }

    let stop_camera = Arc::new(AtomicBool::new(false));
    let camera_stop = stop_camera.clone();
    let camera_events = events.clone();
    let camera_frames = Arc::clone(&frames);
    let camera = tokio::task::spawn_blocking(move || {
        capture_camera(video_source, camera_stop, camera_events, camera_frames)
    });

    let _ = events.send(UiEvent::Status("Waiting for an agent…".to_owned()));
    loop {
        tokio::select! {
            command = commands.recv() => {
                if matches!(command, Some(CallCommand::End) | None) {
                    stop_camera.store(true, Ordering::Release);
                    let _ = room.close().await;
                    let _ = camera.await;
                    let _ = events.send(UiEvent::Finished("Call ended.".to_owned()));
                    return;
                }
            }
            event = room_events.recv() => {
                match event {
                    Some(RoomEvent::ParticipantConnected(participant)) => {
                        if participant.attributes().get("role").is_some_and(|role| role == "agent") {
                            let name = participant.name();
                            let _ = events.send(UiEvent::Status(if name.is_empty() {
                                "Connected to an agent".to_owned()
                            } else {
                                format!("Connected to {name}")
                            }));
                        }
                    }
                    Some(RoomEvent::ParticipantDisconnected(participant))
                        if participant.attributes().get("role").is_some_and(|role| role == "agent") =>
                    {
                        stop_camera.store(true, Ordering::Release);
                        let _ = room.close().await;
                        let _ = camera.await;
                        let _ = events.send(UiEvent::Finished("The agent left the call.".to_owned()));
                        return;
                    }
                    Some(RoomEvent::TrackSubscribed {
                        track: livekit::prelude::RemoteTrack::Video(track),
                        participant,
                        ..
                    }) if participant.attributes().get("role").is_some_and(|role| role == "agent") => {
                        let video_frames = Arc::clone(&frames);
                        tokio::spawn(async move {
                            let mut stream = NativeVideoStream::new(track.rtc_track());
                            while let Some(frame) = stream.next().await {
                                if let Some((width, height, pixels)) = frame_to_rgba(&frame) {
                                    video_frames.lock().expect("video frame mailbox poisoned").remote =
                                        Some(UiFrame { width, height, pixels });
                                }
                            }
                        });
                    }
                    Some(RoomEvent::ConnectionStateChanged(state)) => {
                        let _ = events.send(UiEvent::Status(match state {
                            livekit::ConnectionState::Reconnecting => "Restoring call…".to_owned(),
                            livekit::ConnectionState::Connected => "Waiting for an agent…".to_owned(),
                            _ => "Call connection closed.".to_owned(),
                        }));
                    }
                    Some(_) => {}
                    None => {
                        stop_camera.store(true, Ordering::Release);
                        let _ = camera.await;
                        let _ = events.send(UiEvent::Finished("Call ended.".to_owned()));
                        return;
                    }
                }
            }
        }
    }
}

fn capture_camera(
    source: NativeVideoSource,
    stop: Arc<AtomicBool>,
    events: mpsc::Sender<UiEvent>,
    frames: Arc<Mutex<VideoFrames>>,
) {
    let result = capture_camera_inner(source, &stop, &frames);
    if let Err(error) = result {
        if !stop.load(Ordering::Acquire) {
            let _ = events.send(UiEvent::Status(format!("Camera unavailable: {error}")));
        }
    }
}

fn capture_camera_inner(
    source: NativeVideoSource,
    stop: &AtomicBool,
    frames: &Mutex<VideoFrames>,
) -> Result<(), Box<dyn Error + Send + Sync>> {
    gst::init()?;
    let pipeline = gst::parse::launch(
        "autovideosrc ! videoconvert ! video/x-raw,format=RGB,width=640,height=480,framerate=20/1 ! appsink name=framesink max-buffers=1 drop=true sync=false",
    )?
    .downcast::<gst::Pipeline>()
    .map_err(|_| "camera pipeline is not a GStreamer pipeline")?;
    let sink = pipeline
        .by_name("framesink")
        .ok_or("camera pipeline has no frame sink")?
        .downcast::<gst_app::AppSink>()
        .map_err(|_| "camera pipeline sink has an invalid type")?;
    pipeline.set_state(gst::State::Playing)?;

    while !stop.load(Ordering::Acquire) {
        let Some(sample) = sink.try_pull_sample(gst::ClockTime::from_mseconds(100)) else {
            continue;
        };
        let caps = sample
            .caps()
            .ok_or("camera produced a frame without caps")?;
        let info = gst_video::VideoInfo::from_caps(caps)?;
        let buffer = sample.buffer().ok_or("camera produced an empty frame")?;
        let map = buffer.map_readable()?;
        let width = info.width();
        let height = info.height();
        let stride = info.stride()[0] as usize;
        let offset = info.offset()[0] as usize;
        let rgb = map.as_slice();
        let mut yuv = I420Buffer::new(width, height);
        let (ys, us, vs) = yuv.strides();
        let (y_plane, u_plane, v_plane) = yuv.data_mut();
        let mut rgba = vec![0; width as usize * height as usize * 4];

        for y in 0..height as usize {
            for x in 0..width as usize {
                let i = offset + y * stride + x * 3;
                let r = rgb[i] as i32;
                let g = rgb[i + 1] as i32;
                let b = rgb[i + 2] as i32;
                let yy = ((66 * r + 129 * g + 25 * b + 128) >> 8) + 16;
                y_plane[y * ys as usize + x] = yy.clamp(16, 235) as u8;
                if y % 2 == 0 && x % 2 == 0 {
                    let uv = (y / 2) * us as usize + x / 2;
                    u_plane[uv] =
                        (((-38 * r - 74 * g + 112 * b + 128) >> 8) + 128).clamp(16, 240) as u8;
                    v_plane[(y / 2) * vs as usize + x / 2] =
                        (((112 * r - 94 * g - 18 * b + 128) >> 8) + 128).clamp(16, 240) as u8;
                }
                let rgba_index = (y * width as usize + x) * 4;
                rgba[rgba_index..rgba_index + 4].copy_from_slice(&[r as u8, g as u8, b as u8, 255]);
            }
        }
        source.capture_frame(&VideoFrame::new(VideoRotation::VideoRotation0, yuv));
        frames.lock().expect("video frame mailbox poisoned").local =
            Some(UiFrame { width, height, pixels: rgba });
    }

    let _ = pipeline.set_state(gst::State::Null);
    Ok(())
}

fn frame_to_rgba<B: AsRef<dyn VideoBuffer>>(frame: &VideoFrame<B>) -> Option<(u32, u32, Vec<u8>)> {
    let buffer = frame.buffer.as_ref().as_i420()?;
    let width = buffer.width();
    let height = buffer.height();
    let (stride_y, stride_u, stride_v) = buffer.strides();
    let (y_plane, u_plane, v_plane) = buffer.data();
    let mut rgba = vec![0; width as usize * height as usize * 4];
    for y in 0..height as usize {
        for x in 0..width as usize {
            let yy = (y_plane[y * stride_y as usize + x] as i32 - 16).max(0);
            let uu = u_plane[(y / 2) * stride_u as usize + x / 2] as i32 - 128;
            let vv = v_plane[(y / 2) * stride_v as usize + x / 2] as i32 - 128;
            let i = (y * width as usize + x) * 4;
            rgba[i] = ((298 * yy + 409 * vv + 128) >> 8).clamp(0, 255) as u8;
            rgba[i + 1] = ((298 * yy - 100 * uu - 208 * vv + 128) >> 8).clamp(0, 255) as u8;
            rgba[i + 2] = ((298 * yy + 516 * uu + 128) >> 8).clamp(0, 255) as u8;
            rgba[i + 3] = 255;
        }
    }
    Some((width, height, rgba))
}

fn texture(width: u32, height: u32, pixels: Vec<u8>) -> gtk::gdk::MemoryTexture {
    let bytes = glib::Bytes::from_owned(pixels);
    gtk::gdk::MemoryTexture::new(
        width as i32,
        height as i32,
        gtk::gdk::MemoryFormat::R8g8b8a8,
        &bytes,
        width as usize * 4,
    )
}

fn build_window(app: &gtk::Application, client: Client, api_url: String) {
    let provider = gtk::CssProvider::new();
    provider.load_from_data(
        "
        * { font-family: sans-serif; }
        window { background: #e9edf3; }
        .device-frame {
          min-width: 720px; min-height: 580px; padding: 18px;
          border: 1px solid #626a75; border-radius: 34px;
          background: linear-gradient(145deg, #343a43, #12161d 70%, #292f38);
          box-shadow: 0 24px 60px #17263e40;
        }
        .bezel-top { min-height: 32px; }
        .lens { min-width: 10px; min-height: 10px; border-radius: 50%; background: #111827; border: 2px solid #8993a2; }
        .screen {
          border: 4px solid #090b0f; border-radius: 12px;
          background: #f7f8fb; color: #17263e;
        }
        .screen-content { padding: 30px; }
        .brand { color: #52647a; font-size: 19px; font-weight: 700; }
        .title { color: #17263e; font-size: 48px; font-weight: 750; letter-spacing: -1.5px; }
        .status { color: #52647a; font-size: 20px; }
        .video-stage { margin: 4px 0; }
        .video-feed { min-width: 280px; min-height: 210px; border-radius: 12px; background: #111827; }
        .call-button {
          min-width: 260px; min-height: 68px; padding: 0 28px;
          border-radius: 18px; border: 0;
          background: #2145e6; color: white; font-size: 22px; font-weight: 700;
        }
        .call-button:hover { background: #183bcf; }
        .call-button:disabled { background: #8798e8; }
        .bezel-bottom { min-height: 100px; }
        .hardware-button {
          min-width: 76px; min-height: 76px; border-radius: 50%;
          border: 4px solid #aeb8c5; background: #2145e6;
        }
        ",
    );
    if let Some(display) = gtk::gdk::Display::default() {
        gtk::style_context_add_provider_for_display(
            &display,
            &provider,
            gtk::STYLE_PROVIDER_PRIORITY_APPLICATION,
        );
    }

    let window = gtk::ApplicationWindow::builder()
        .application(app)
        .title("HelpBox")
        .default_width(1000)
        .default_height(760)
        .build();

    let frame = gtk::Box::new(gtk::Orientation::Vertical, 0);
    frame.add_css_class("device-frame");
    frame.set_halign(gtk::Align::Center);
    frame.set_valign(gtk::Align::Center);
    frame.set_hexpand(true);
    frame.set_vexpand(true);

    let bezel_top = gtk::Box::new(gtk::Orientation::Horizontal, 0);
    bezel_top.add_css_class("bezel-top");
    bezel_top.set_halign(gtk::Align::Center);
    let lens = gtk::Box::new(gtk::Orientation::Vertical, 0);
    lens.add_css_class("lens");
    bezel_top.append(&lens);
    frame.append(&bezel_top);

    let screen = gtk::Box::new(gtk::Orientation::Vertical, 0);
    screen.add_css_class("screen");
    screen.set_hexpand(true);
    screen.set_vexpand(true);
    let content = gtk::Box::new(gtk::Orientation::Vertical, 20);
    content.add_css_class("screen-content");
    content.set_halign(gtk::Align::Center);
    content.set_valign(gtk::Align::Center);
    content.set_hexpand(true);
    content.set_vexpand(true);

    let brand = gtk::Label::new(Some("Demo  ·  HelpBox"));
    brand.add_css_class("brand");
    content.append(&brand);

    let title = gtk::Label::new(Some("Need help?"));
    title.add_css_class("title");
    content.append(&title);

    let video_stage = gtk::Box::new(gtk::Orientation::Horizontal, 12);
    video_stage.add_css_class("video-stage");
    video_stage.set_halign(gtk::Align::Center);
    video_stage.set_visible(false);
    let local_picture = gtk::Picture::new();
    local_picture.add_css_class("video-feed");
    local_picture.set_size_request(280, 210);
    local_picture.set_can_shrink(true);
    let remote_picture = gtk::Picture::new();
    remote_picture.add_css_class("video-feed");
    remote_picture.set_size_request(280, 210);
    remote_picture.set_can_shrink(true);
    video_stage.append(&local_picture);
    video_stage.append(&remote_picture);
    content.append(&video_stage);

    let status = gtk::Label::new(Some("Talk to an agent by video."));
    status.add_css_class("status");
    status.set_wrap(true);
    status.set_justify(gtk::Justification::Center);
    content.append(&status);

    let call_button = gtk::Button::with_label("Call an agent");
    call_button.add_css_class("call-button");
    content.append(&call_button);
    screen.append(&content);
    frame.append(&screen);

    let bezel_bottom = gtk::Box::new(gtk::Orientation::Horizontal, 0);
    bezel_bottom.add_css_class("bezel-bottom");
    bezel_bottom.set_halign(gtk::Align::Center);
    bezel_bottom.set_valign(gtk::Align::Center);
    let hardware_button = gtk::Button::with_label("☎");
    hardware_button.add_css_class("hardware-button");
    bezel_bottom.append(&hardware_button);
    frame.append(&bezel_bottom);

    let state = Rc::new(AppState {
        status,
        call_button: call_button.clone(),
        video_stage,
        local_picture,
        remote_picture,
        command: RefCell::new(None),
        client,
        api_url,
    });
    let state_weak = Rc::downgrade(&state);
    call_button.connect_clicked(move |_| {
        if let Some(state) = state_weak.upgrade() {
            state.start();
        }
    });
    let state_weak = Rc::downgrade(&state);
    hardware_button.connect_clicked(move |_| {
        if let Some(state) = state_weak.upgrade() {
            state.start();
        }
    });

    window.set_child(Some(&frame));
    window.fullscreen();
    window.present();
}

pub fn run(client: Client, api_url: String) -> Result<(), Box<dyn Error>> {
    let app = gtk::Application::builder()
        .application_id("live.helpbox.kiosk")
        .flags(gtk::gio::ApplicationFlags::NON_UNIQUE)
        .build();
    app.connect_activate(move |app| build_window(app, client.clone(), api_url.clone()));
    app.run_with_args(&["helpbox-embedded"]);
    Ok(())
}
