use crate::icons::{draw_bezel_icon, make_camera_lens, make_chevron, make_speaker_grille, BezelIcon, ChevronTone};
use crate::media::{
    capture_camera_loop, decode_embedded_image, lock_frames, new_video_source,
    remote_frame_to_rgb, RgbFrame, VideoFrames,
};
use crate::{create_box_call, BoxCall};
use futures_util::StreamExt;
use gtk::glib;
use gtk::prelude::*;
use gtk4 as gtk;
use livekit::{
    data_stream::api::SendByteOptions,
    options::TrackPublishOptions,
    prelude::{LocalAudioTrack, LocalTrack, RemoteTrack, TrackKind},
    track::TrackSource,
    webrtc::video_stream::native::NativeVideoStream,
    PlatformAudio, Room, RoomEvent, RoomOptions,
};
use reqwest::blocking::Client;
use std::{
    cell::{Cell, RefCell},
    error::Error,
    rc::{Rc, Weak},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender};
use tokio::task::JoinHandle;

const HOLD_THRESHOLD: Duration = Duration::from_millis(800);
const AD_ROTATION_INTERVAL: Duration = Duration::from_secs(6);
const FRAME_POLL_INTERVAL: Duration = Duration::from_millis(33);
const RESULT_RESET_NORMAL: Duration = Duration::from_secs(5);
const RESULT_RESET_ERROR: Duration = Duration::from_secs(15);
const DOC_SENT_TOAST: Duration = Duration::from_millis(2500);
const FILE_TOPIC: &str = "helpbox-files";
const DOCUMENT_FILENAME: &str = "document.jpg";
const JPEG_QUALITY: u8 = 92;

const LOGO_PNG: &[u8] =
    include_bytes!("../../cloud/clients/webclient/public/assets/helpbox-logo.png");
const AD_COCA_COLA: &[u8] =
    include_bytes!("../../cloud/integrations/demo/public/assets/ads/coca-cola.png");
const AD_EUROSTAR: &[u8] =
    include_bytes!("../../cloud/integrations/demo/public/assets/ads/eurostar.webp");
const AD_MCDONALDS: &[u8] =
    include_bytes!("../../cloud/integrations/demo/public/assets/ads/mcdonalds.webp");

const KIOSK_CSS: &str = "
window.kiosk-window {
  background: linear-gradient(160deg, #aeb8c6 0%, #7d8897 58%, #545f6d 100%);
  color: #141a32;
  font-family: sans-serif;
}

.kiosk-shell {
  padding: 20px;
}

.device-frame {
  border-radius: 36px;
  padding: 0 24px;
  border: 2px solid #969fa9;
  background: linear-gradient(122deg, #4b5058 0%, #24282e 24%, #101318 68%, #272c33 100%);
  box-shadow: 0 22px 48px rgba(10, 15, 24, 0.45);
}

.bezel-top {
  min-height: 44px;
}

.bezel-bottom {
  min-height: 118px;
}

.kiosk-screen {
  border-radius: 14px;
  border: 5px solid #090b0f;
  background: #002157;
  color: #002157;
}

.home-screen {
  background: #ffffff;
}

.lockup {
  color: #141a32;
}

.lockup-brand {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.6px;
  color: #080c13;
}

.lockup-divider {
  min-width: 1px;
  min-height: 30px;
  background: #bac4d3;
}

.home-title {
  font-size: 40px;
  font-weight: 700;
  letter-spacing: -0.8px;
  color: #080c13;
}

.home-guide {
  min-width: 320px;
  padding: 22px 34px 12px 34px;
  border-radius: 36px 36px 0 0;
  border: 0;
  background: #002157;
  color: #ffffff;
  box-shadow: 0 8px 20px rgba(0, 24, 63, 0.25);
}

.home-guide:hover {
  background: #082e6e;
}

.home-guide-title {
  font-size: 28px;
  font-weight: 500;
  color: #ffffff;
}

.home-guide-sub {
  font-size: 18px;
  font-weight: 400;
  color: #d3e4ff;
}

.call-screen {
  padding: 18px 18px 0 18px;
  background: #002157;
}

.panel-card {
  border-radius: 26px;
  background: #f4f6fa;
}

.media-stage {
  border-radius: 24px 24px 0 0;
  background: #ffffff;
  min-width: 180px;
  min-height: 180px;
}

.media-stage-dark {
  background: #0f172a;
}

.status-bar {
  min-height: 56px;
  padding: 8px 18px;
  border-radius: 0 0 26px 26px;
  background: #f4f6fa;
}

.agent-name {
  font-size: 20px;
  font-weight: 600;
  color: #002157;
}

.self-title {
  font-size: 18px;
  font-weight: 600;
  color: #002157;
}

.badge {
  padding: 5px 12px;
  border-radius: 999px;
  background: #ffffff;
  color: #2046c5;
  font-size: 14px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(0, 24, 63, 0.12);
}

.badge-online {
  color: #168824;
}

.badge-warn {
  color: #a42540;
}

.camera-message {
  font-size: 17px;
  font-weight: 500;
  color: #52647a;
}

.audio-only-pill {
  padding: 10px 18px;
  border-radius: 999px;
  background: #edf7f3;
  color: #0d5c46;
  font-size: 18px;
  font-weight: 600;
}

.hint-dock {
  min-height: 68px;
  padding: 10px 28px 8px 28px;
  border-radius: 26px 26px 0 0;
  background: #f4f6fa;
}

.hint-text {
  font-size: 18px;
  font-weight: 600;
  color: #002157;
}

.hint-text-muted {
  color: #52647a;
  font-weight: 500;
}

.scan-screen {
  padding: 20px 24px 18px 24px;
  background: #002157;
}

.scan-heading {
  font-size: 24px;
  font-weight: 700;
  color: #ffffff;
}

.scan-stage {
  border-radius: 22px;
  border: 2px solid rgba(255, 255, 255, 0.25);
  background: #0b1220;
}

.scan-notice {
  padding: 8px 20px;
  border-radius: 999px;
  background: #f4f6fa;
  color: #002157;
  font-size: 17px;
  font-weight: 600;
}

.result-screen {
  background: #002157;
  padding: 24px;
}

.farewell-card {
  padding: 36px 46px;
  border-radius: 28px;
  background: #f4f6fa;
  box-shadow: 0 12px 32px rgba(0, 12, 36, 0.26);
}

.farewell-title {
  font-size: 36px;
  font-weight: 700;
  color: #002157;
}

.farewell-detail {
  font-size: 20px;
  font-weight: 400;
  color: #52647a;
}

.farewell-error .farewell-title {
  color: #a42540;
}

.hardware-button {
  min-width: 82px;
  min-height: 82px;
  padding: 0;
  border-radius: 999px;
  border: 4px solid #9deaff;
  background: linear-gradient(155deg, #438dff 0%, #2145e6 60%, #122585 100%);
  box-shadow: 0 0 16px rgba(75, 170, 255, 0.7), 0 6px 18px rgba(0, 0, 0, 0.65);
}

.hardware-button:focus-visible {
  outline: 3px solid #ffa500;
  outline-offset: 6px;
}

.hardware-button.action-call {
  border-color: #ffbec9;
  background: linear-gradient(145deg, #fa697e 0%, #ba173c 100%);
  box-shadow: 0 0 16px rgba(250, 105, 126, 0.55), 0 6px 18px rgba(0, 0, 0, 0.65);
}

.hardware-button.pressed {
  opacity: 0.88;
}

.hardware-button.holding {
  outline: 5px solid #ffffff;
  outline-offset: 7px;
}

.hardware-button.hold-ready {
  outline: 7px solid #54ffcf;
  outline-offset: 7px;
}
";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Screen {
    Home,
    Call,
    ScanViewfinder,
    ScanReview,
    Result,
}

#[derive(Clone, Debug, PartialEq, Eq)]
enum ConnectionBadge {
    Connecting,
    Reconnecting,
    Connected,
}

impl ConnectionBadge {
    fn label(&self) -> &'static str {
        match self {
            Self::Connecting => "Connecting",
            Self::Reconnecting => "Reconnecting",
            Self::Connected => "Connected",
        }
    }

    fn is_online(&self) -> bool {
        matches!(self, Self::Connected)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct CallOutcome {
    is_error: bool,
    title: &'static str,
    detail: String,
}

impl CallOutcome {
    fn finished(had_agent: bool, error: Option<String>) -> Self {
        if let Some(detail) = error {
            Self {
                is_error: true,
                title: if had_agent {
                    "Call interrupted"
                } else {
                    "Unable to connect"
                },
                detail,
            }
        } else if had_agent {
            Self {
                is_error: false,
                title: "Call ended.",
                detail: "Have a great day".to_owned(),
            }
        } else {
            Self {
                is_error: false,
                title: "Call cancelled.",
                detail: "Press the button to call again.".to_owned(),
            }
        }
    }
}

fn button_appearance(screen: Screen) -> (BezelIcon, bool, &'static str) {
    match screen {
        Screen::Home | Screen::Result => (BezelIcon::Call, false, "Call an agent"),
        Screen::Call => (BezelIcon::Hangup, true, "End call"),
        Screen::ScanViewfinder => (BezelIcon::Scan, false, "Capture document"),
        Screen::ScanReview => (BezelIcon::Send, false, "Send document"),
    }
}

fn is_agent_participant(attributes: &std::collections::HashMap<String, String>) -> bool {
    attributes.get("role").is_some_and(|role| role == "agent")
}

enum UiEvent {
    AgentJoined { name: String },
    AgentVideoState { visible: bool },
    ConnectionBadge { name: String, badge: ConnectionBadge },
    CameraReady,
    CameraUnavailable,
    MicUnavailable,
    DocumentSent,
    DocumentSendFailed,
    Finished(CallOutcome),
}

enum CallCommand {
    End,
    SendDocument(Vec<u8>),
}

struct ActiveCall {
    command_tx: UnboundedSender<CallCommand>,
    cancelled: Arc<AtomicBool>,
    had_agent: bool,
    camera_ready: bool,
    sending_doc: bool,
    captured_frame: Option<RgbFrame>,
    agent_video_visible: bool,
    doc_sent_until: Option<Instant>,
    poll_source: Option<glib::SourceId>,
}

struct AppState {
    stack: gtk::Stack,
    // Call UI
    agent_stage_stack: gtk::Stack,
    ad_picture: gtk::Picture,
    remote_picture: gtk::Picture,
    agent_name_label: gtk::Label,
    agent_badge_label: gtk::Label,
    local_stage_stack: gtk::Stack,
    local_picture: gtk::Picture,
    local_status_label: gtk::Label,
    self_status_badge: gtk::Label,
    mic_badge: gtk::Label,
    hint_dock: gtk::Box,
    hint_tap_label: gtk::Label,
    hint_arrow: gtk::DrawingArea,
    hint_hold_label: gtk::Label,
    // Scan UI
    scan_heading: gtk::Label,
    scan_stage_stack: gtk::Stack,
    viewfinder_picture: gtk::Picture,
    review_picture: gtk::Picture,
    scan_notice: gtk::Label,
    // Result UI
    farewell_card: gtk::Box,
    result_title: gtk::Label,
    result_detail: gtk::Label,
    // Bezel button
    hardware_button: gtk::Button,
    hardware_icon: gtk::DrawingArea,
    icon_state: Cell<BezelIcon>,
    // State
    screen: Cell<Screen>,
    active: RefCell<Option<ActiveCall>>,
    reset_timer: RefCell<Option<glib::SourceId>>,
    hold_timer: RefCell<Option<glib::SourceId>>,
    pressed_at: Cell<Option<Instant>>,
    // Ads
    ads: Vec<gtk::gdk::Texture>,
    ad_index: Cell<usize>,
    // HTTP config
    client: Client,
    api_url: String,
}

impl AppState {
    fn set_screen(&self, screen: Screen) {
        self.screen.set(screen);
        let page = match screen {
            Screen::Home => "home",
            Screen::Call => "call",
            Screen::ScanViewfinder | Screen::ScanReview => "scan",
            Screen::Result => "result",
        };
        self.stack.set_visible_child_name(page);

        let (icon, is_call_red, label) = button_appearance(screen);
        self.icon_state.set(icon);
        self.hardware_icon.queue_draw();
        if is_call_red {
            self.hardware_button.add_css_class("action-call");
        } else {
            self.hardware_button.remove_css_class("action-call");
        }
        self.hardware_button
            .update_property(&[gtk::accessible::Property::Label(label)]);
        self.reset_press();
        self.update_hint();
    }

    fn cancel_reset_timer(&self) {
        if let Some(id) = self.reset_timer.borrow_mut().take() {
            id.remove();
        }
    }

    fn can_hold_action(&self) -> bool {
        match self.screen.get() {
            Screen::Call => self
                .active
                .borrow()
                .as_ref()
                .is_some_and(|call| call.had_agent && call.camera_ready),
            Screen::ScanViewfinder | Screen::ScanReview => true,
            Screen::Home | Screen::Result => false,
        }
    }

    fn update_hint(&self) {
        let active = self.active.borrow();
        let Some(call) = active.as_ref() else {
            self.hint_dock.set_visible(false);
            return;
        };
        if self.screen.get() != Screen::Call {
            self.hint_dock.set_visible(false);
            return;
        }
        self.hint_dock.set_visible(true);

        if call.had_agent {
            self.hint_tap_label.set_text("Press to end call");
            let show_sent = call
                .doc_sent_until
                .is_some_and(|until| Instant::now() < until);
            if show_sent {
                self.hint_hold_label.set_text("Document sent");
                self.hint_hold_label.set_visible(true);
            } else if call.camera_ready {
                self.hint_hold_label.set_text("Hold to scan a document");
                self.hint_hold_label.set_visible(true);
            } else {
                self.hint_hold_label.set_text("");
                self.hint_hold_label.set_visible(false);
            }
            self.hint_arrow.set_visible(true);
        } else {
            self.hint_tap_label.set_text("Press to cancel call");
            self.hint_hold_label.set_text("");
            self.hint_hold_label.set_visible(false);
            self.hint_arrow.set_visible(true);
        }
    }

    fn set_agent_badge(&self, name: &str, badge: &ConnectionBadge) {
        self.agent_name_label.set_text(name);
        self.agent_badge_label.set_text(badge.label());
        if badge.is_online() {
            self.agent_badge_label.add_css_class("badge-online");
        } else {
            self.agent_badge_label.remove_css_class("badge-online");
        }
    }

    fn reset_press(&self) {
        self.pressed_at.set(None);
        if let Some(id) = self.hold_timer.borrow_mut().take() {
            id.remove();
        }
        self.hardware_button.remove_css_class("pressed");
        self.hardware_button.remove_css_class("holding");
        self.hardware_button.remove_css_class("hold-ready");
    }

    fn on_button_press(self: &Rc<Self>) {
        if self.pressed_at.get().is_some() {
            return;
        }
        self.pressed_at.set(Some(Instant::now()));
        self.hardware_button.add_css_class("pressed");

        if self.can_hold_action() {
            self.hardware_button.add_css_class("holding");
            let weak: Weak<Self> = Rc::downgrade(self);
            let timer = glib::timeout_add_local_once(HOLD_THRESHOLD, move || {
                let Some(state) = weak.upgrade() else {
                    return;
                };
                state.hold_timer.borrow_mut().take();
                if state.pressed_at.get().is_some() {
                    state.hardware_button.add_css_class("hold-ready");
                }
            });
            *self.hold_timer.borrow_mut() = Some(timer);
        }
    }

    fn on_button_release(self: &Rc<Self>) {
        let Some(started) = self.pressed_at.get() else {
            return;
        };
        let held = started.elapsed() >= HOLD_THRESHOLD;
        self.reset_press();
        self.operate(held);
    }

    fn operate(self: &Rc<Self>, held: bool) {
        let screen = self.screen.get();
        match screen {
            Screen::Home | Screen::Result => self.start_call(),
            Screen::Call => {
                if held && self.can_hold_action() {
                    self.enter_scan();
                } else {
                    self.end_call(false);
                }
            }
            Screen::ScanViewfinder => {
                if self.active.borrow().as_ref().is_some_and(|c| c.sending_doc) {
                    return;
                }
                if held {
                    self.cancel_scan();
                } else {
                    self.capture_scan();
                }
            }
            Screen::ScanReview => {
                if self.active.borrow().as_ref().is_some_and(|c| c.sending_doc) {
                    return;
                }
                if held {
                    self.cancel_scan();
                } else {
                    self.send_scan();
                }
            }
        }
    }

    fn start_call(self: &Rc<Self>) {
        if self.active.borrow().is_some() {
            return;
        }
        self.cancel_reset_timer();

        // Reset call visuals cleanly before transitioning.
        self.remote_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.local_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.viewfinder_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.review_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.agent_stage_stack.set_visible_child_name("ad");
        self.local_status_label.set_text("Starting camera…");
        self.local_stage_stack.set_visible_child_name("message");
        self.self_status_badge.set_visible(false);
        self.mic_badge.set_visible(false);
        self.set_agent_badge("Waiting for an agent", &ConnectionBadge::Connecting);

        let (command_tx, command_rx) = tokio::sync::mpsc::unbounded_channel();
        let (event_tx, event_rx) = mpsc::channel();
        let cancelled = Arc::new(AtomicBool::new(false));
        let frames = Arc::new(Mutex::new(VideoFrames::default()));

        let client = self.client.clone();
        let api_url = self.api_url.clone();
        let worker_cancel = Arc::clone(&cancelled);
        let worker_frames = Arc::clone(&frames);

        thread::spawn(move || {
            if worker_cancel.load(Ordering::Acquire) {
                return;
            }
            let call = match create_box_call(&client, &api_url) {
                Ok(call) => call,
                Err(_) => {
                    if !worker_cancel.load(Ordering::Acquire) {
                        let _ = event_tx.send(UiEvent::Finished(CallOutcome::finished(
                            false,
                            Some("The service is unavailable. Please try again.".to_owned()),
                        )));
                    }
                    return;
                }
            };
            if worker_cancel.load(Ordering::Acquire) {
                return;
            }
            let runtime = match tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
            {
                Ok(runtime) => runtime,
                Err(error) => {
                    if !worker_cancel.load(Ordering::Acquire) {
                        let _ = event_tx.send(UiEvent::Finished(CallOutcome::finished(
                            false,
                            Some(format!("Could not start call services: {error}")),
                        )));
                    }
                    return;
                }
            };
            runtime.block_on(run_call(
                call,
                command_rx,
                event_tx,
                worker_frames,
                worker_cancel,
            ));
        });

        let weak: Weak<Self> = Rc::downgrade(self);
        let poll_frames = Arc::clone(&frames);
        let poll_source = glib::timeout_add_local(FRAME_POLL_INTERVAL, move || {
            let Some(state) = weak.upgrade() else {
                return glib::ControlFlow::Break;
            };
            while let Ok(event) = event_rx.try_recv() {
                if state.handle_ui_event(event) {
                    return glib::ControlFlow::Break;
                }
            }

            let (local_frame, remote_frame) = {
                let mut mailbox = lock_frames(&poll_frames);
                (mailbox.local.take(), mailbox.remote.take())
            };

            if let Some(frame) = local_frame {
                if state.screen.get() == Screen::ScanViewfinder {
                    state.viewfinder_picture.set_paintable(Some(&frame.to_texture()));
                }
                state
                    .local_picture
                    .set_paintable(Some(&frame.to_mirrored_texture()));
            }
            if let Some(frame) = remote_frame {
                state
                    .remote_picture
                    .set_paintable(Some(&frame.to_texture()));
                if state
                    .active
                    .borrow()
                    .as_ref()
                    .is_some_and(|c| c.had_agent && c.agent_video_visible)
                {
                    state.agent_stage_stack.set_visible_child_name("video");
                }
            }

            // Refresh hint once the "Document sent" confirmation expires.
            let expired_toast = state
                .active
                .borrow()
                .as_ref()
                .and_then(|c| c.doc_sent_until)
                .is_some_and(|until| Instant::now() >= until);
            if expired_toast {
                if let Some(call) = state.active.borrow_mut().as_mut() {
                    call.doc_sent_until = None;
                }
                state.update_hint();
            }

            glib::ControlFlow::Continue
        });

        // Stash frames mailbox inside poll closure; store call handle.
        let mut active = self.active.borrow_mut();
        *active = Some(ActiveCall {
            command_tx,
            cancelled,
            had_agent: false,
            camera_ready: false,
            sending_doc: false,
            captured_frame: None,
            agent_video_visible: false,
            doc_sent_until: None,
            poll_source: Some(poll_source),
        });
        drop(active);

        // Save frames handle separately? We don't need it on AppState except for scan capture.
        // Swap to store it cleanly in a RefCell on ActiveCall: see `enter_scan` below.
        self.store_frames_for_scan(frames);
        self.set_screen(Screen::Call);
    }

    fn store_frames_for_scan(&self, frames: Arc<Mutex<VideoFrames>>) {
        // Attach the frames mutex directly by capturing it inside a thread-local map keyed by
        // widget pointer so AppState stays compact.
        SCAN_MAILBOX.with(|slot| {
            *slot.borrow_mut() = Some(frames);
        });
    }

    fn handle_ui_event(self: &Rc<Self>, event: UiEvent) -> bool {
        match event {
            UiEvent::AgentJoined { name } => {
                if let Some(call) = self.active.borrow_mut().as_mut() {
                    call.had_agent = true;
                }
                let display_name = if name.is_empty() { "Agent" } else { &name };
                self.set_agent_badge(display_name, &ConnectionBadge::Connected);
                self.self_status_badge.set_visible(true);
                let video_visible = self
                    .active
                    .borrow()
                    .as_ref()
                    .is_some_and(|c| c.agent_video_visible);
                self.agent_stage_stack.set_visible_child_name(if video_visible {
                    "video"
                } else {
                    "audio-only"
                });
                self.update_hint();
            }
            UiEvent::AgentVideoState { visible } => {
                let had_agent = if let Some(call) = self.active.borrow_mut().as_mut() {
                    call.agent_video_visible = visible;
                    call.had_agent
                } else {
                    false
                };
                if had_agent {
                    self.agent_stage_stack.set_visible_child_name(if visible {
                        "video"
                    } else {
                        "audio-only"
                    });
                }
                if !visible {
                    self.remote_picture
                        .set_paintable(None::<&gtk::gdk::Paintable>);
                }
            }
            UiEvent::ConnectionBadge { name, badge } => {
                let display_name = if name.is_empty() {
                    "Waiting for an agent"
                } else {
                    &name
                };
                self.set_agent_badge(display_name, &badge);
            }
            UiEvent::CameraReady => {
                if let Some(call) = self.active.borrow_mut().as_mut() {
                    call.camera_ready = true;
                }
                self.local_stage_stack.set_visible_child_name("video");
                self.update_hint();
            }
            UiEvent::CameraUnavailable => {
                if let Some(call) = self.active.borrow_mut().as_mut() {
                    call.camera_ready = false;
                }
                self.local_picture
                    .set_paintable(None::<&gtk::gdk::Paintable>);
                self.local_status_label.set_text("Camera off");
                self.local_stage_stack.set_visible_child_name("message");
                if matches!(self.screen.get(), Screen::ScanViewfinder | Screen::ScanReview) {
                    self.cancel_scan();
                } else {
                    self.update_hint();
                }
            }
            UiEvent::MicUnavailable => {
                self.mic_badge.set_visible(true);
            }
            UiEvent::DocumentSent => {
                if let Some(call) = self.active.borrow_mut().as_mut() {
                    call.sending_doc = false;
                    call.captured_frame = None;
                    call.doc_sent_until = Some(Instant::now() + DOC_SENT_TOAST);
                }
                self.review_picture
                    .set_paintable(None::<&gtk::gdk::Paintable>);
                self.viewfinder_picture
                    .set_paintable(None::<&gtk::gdk::Paintable>);
                self.set_screen(Screen::Call);
            }
            UiEvent::DocumentSendFailed => {
                if let Some(call) = self.active.borrow_mut().as_mut() {
                    call.sending_doc = false;
                }
                if self.screen.get() == Screen::ScanReview {
                    self.scan_heading.set_text("Photo not sent");
                    self.scan_notice.set_text("Press to retry · Hold to cancel");
                }
            }
            UiEvent::Finished(outcome) => {
                self.finish_call(outcome);
                return true;
            }
        }
        false
    }

    fn end_call(self: &Rc<Self>, silent: bool) {
        let (cancelled, had_agent, command_tx, poll_source) = {
            let mut slot = self.active.borrow_mut();
            let Some(mut call) = slot.take() else {
                return;
            };
            call.cancelled.store(true, Ordering::Release);
            let _ = call.command_tx.send(CallCommand::End);
            (
                call.cancelled,
                call.had_agent,
                call.command_tx,
                call.poll_source.take(),
            )
        };
        drop((cancelled, command_tx));
        if let Some(id) = poll_source {
            id.remove();
        }
        SCAN_MAILBOX.with(|slot| {
            slot.borrow_mut().take();
        });
        if !silent {
            self.show_result(CallOutcome::finished(had_agent, None));
        }
    }

    fn finish_call(self: &Rc<Self>, outcome: CallOutcome) {
        let poll_source = self
            .active
            .borrow_mut()
            .take()
            .and_then(|mut c| c.poll_source.take());
        if let Some(id) = poll_source {
            id.remove();
        }
        SCAN_MAILBOX.with(|slot| {
            slot.borrow_mut().take();
        });
        self.show_result(outcome);
    }

    fn show_result(self: &Rc<Self>, outcome: CallOutcome) {
        self.remote_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.local_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.viewfinder_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.review_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);

        if outcome.is_error {
            self.farewell_card.add_css_class("farewell-error");
        } else {
            self.farewell_card.remove_css_class("farewell-error");
        }
        self.result_title.set_text(outcome.title);
        self.result_detail.set_text(&outcome.detail);
        self.set_screen(Screen::Result);

        self.cancel_reset_timer();
        let delay = if outcome.is_error {
            RESULT_RESET_ERROR
        } else {
            RESULT_RESET_NORMAL
        };
        let weak: Weak<Self> = Rc::downgrade(self);
        let timer = glib::timeout_add_local_once(delay, move || {
            let Some(state) = weak.upgrade() else {
                return;
            };
            state.reset_timer.borrow_mut().take();
            if state.screen.get() == Screen::Result {
                state.set_screen(Screen::Home);
            }
        });
        *self.reset_timer.borrow_mut() = Some(timer);
    }

    fn enter_scan(&self) {
        let latest = SCAN_MAILBOX.with(|slot| {
            slot.borrow()
                .as_ref()
                .and_then(|m| lock_frames(m).latest_local.clone())
        });
        if let Some(frame) = latest {
            self.viewfinder_picture
                .set_paintable(Some(&frame.to_texture()));
        }
        self.scan_heading
            .set_text("Fit the whole document in the frame");
        self.scan_notice
            .set_text("Press to capture · Hold to cancel");
        self.scan_stage_stack.set_visible_child_name("viewfinder");
        self.set_screen(Screen::ScanViewfinder);
    }

    fn capture_scan(&self) {
        let latest = SCAN_MAILBOX.with(|slot| {
            slot.borrow()
                .as_ref()
                .and_then(|m| lock_frames(m).latest_local.clone())
        });
        let Some(frame) = latest else {
            return;
        };
        self.review_picture.set_paintable(Some(&frame.to_texture()));
        if let Some(call) = self.active.borrow_mut().as_mut() {
            call.captured_frame = Some(frame);
        }
        self.scan_heading.set_text("Send this photo to the agent?");
        self.scan_notice.set_text("Press to send · Hold to cancel");
        self.scan_stage_stack.set_visible_child_name("review");
        self.set_screen(Screen::ScanReview);
    }

    fn cancel_scan(&self) {
        if let Some(call) = self.active.borrow_mut().as_mut() {
            call.captured_frame = None;
            call.sending_doc = false;
        }
        self.viewfinder_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.review_picture
            .set_paintable(None::<&gtk::gdk::Paintable>);
        self.set_screen(Screen::Call);
    }

    fn send_scan(&self) {
        let (frame, command_tx) = {
            let mut slot = self.active.borrow_mut();
            let Some(call) = slot.as_mut() else {
                return;
            };
            let Some(frame) = call.captured_frame.clone() else {
                return;
            };
            call.sending_doc = true;
            (frame, call.command_tx.clone())
        };
        self.scan_notice.set_text("Sending…");
        match frame.encode_jpeg(JPEG_QUALITY) {
            Ok(jpeg) => {
                if command_tx.send(CallCommand::SendDocument(jpeg)).is_err() {
                    if let Some(call) = self.active.borrow_mut().as_mut() {
                        call.sending_doc = false;
                    }
                    self.scan_heading.set_text("Photo not sent");
                    self.scan_notice.set_text("Press to retry · Hold to cancel");
                }
            }
            Err(_) => {
                if let Some(call) = self.active.borrow_mut().as_mut() {
                    call.sending_doc = false;
                }
                self.scan_heading.set_text("Photo not sent");
                self.scan_notice.set_text("Press to retry · Hold to cancel");
            }
        }
    }

    fn rotate_ad(&self) {
        if self.ads.is_empty() {
            return;
        }
        if self.screen.get() == Screen::Call
            && self
                .active
                .borrow()
                .as_ref()
                .is_some_and(|call| !call.had_agent)
        {
            let next = (self.ad_index.get() + 1) % self.ads.len();
            self.ad_index.set(next);
            self.ad_picture.set_paintable(Some(&self.ads[next]));
        }
    }
}

thread_local! {
    static SCAN_MAILBOX: RefCell<Option<Arc<Mutex<VideoFrames>>>> = const { RefCell::new(None) };
}

fn stop_video_task(handle: &mut Option<JoinHandle<()>>) {
    if let Some(task) = handle.take() {
        task.abort();
    }
}

fn spawn_remote_video_task(
    track: livekit::prelude::RemoteVideoTrack,
    frames: Arc<Mutex<VideoFrames>>,
) -> JoinHandle<()> {
    tokio::spawn(async move {
        let mut stream = NativeVideoStream::new(track.rtc_track());
        while let Some(frame) = stream.next().await {
            if let Some(rgb) = remote_frame_to_rgb(&frame) {
                lock_frames(&frames).remote = Some(rgb);
            }
        }
    })
}

async fn run_call(
    call: BoxCall,
    mut commands: UnboundedReceiver<CallCommand>,
    events: mpsc::Sender<UiEvent>,
    frames: Arc<Mutex<VideoFrames>>,
    cancelled: Arc<AtomicBool>,
) {
    let (room, mut room_events) =
        match Room::connect(&call.url, &call.token, RoomOptions::default()).await {
            Ok(connection) => connection,
            Err(_) => {
                if !cancelled.load(Ordering::Acquire) {
                    let _ = events.send(UiEvent::Finished(CallOutcome::finished(
                        false,
                        Some("Could not reach the call service. Please try again.".to_owned()),
                    )));
                }
                return;
            }
        };

    if cancelled.load(Ordering::Acquire) {
        let _ = room.close().await;
        return;
    }

    // Keep PlatformAudio alive for the entire call so WebRTC ADM captures mic
    // and plays remote agent audio with echo cancellation.
    let _audio = match PlatformAudio::new() {
        Ok(audio) => {
            let mic = LocalAudioTrack::create_audio_track("microphone", audio.rtc_source());
            let publish = room
                .local_participant()
                .publish_track(
                    LocalTrack::Audio(mic),
                    TrackPublishOptions {
                        source: TrackSource::Microphone,
                        ..Default::default()
                    },
                )
                .await;
            if publish.is_err() {
                let _ = events.send(UiEvent::MicUnavailable);
                None
            } else {
                Some(audio)
            }
        }
        Err(_) => {
            let _ = events.send(UiEvent::MicUnavailable);
            None
        }
    };

    if cancelled.load(Ordering::Acquire) {
        let _ = room.close().await;
        return;
    }

    // Start camera gracefully — if unavailable, stay in an audio-only call.
    let stop_camera = Arc::new(AtomicBool::new(false));
    let mut camera_task: Option<JoinHandle<()>> = None;
    let (video_source, rtc_video_source) = new_video_source();
    let camera_track =
        livekit::prelude::LocalVideoTrack::create_video_track("camera", rtc_video_source);
    let camera_published = room
        .local_participant()
        .publish_track(
            LocalTrack::Video(camera_track),
            TrackPublishOptions {
                source: TrackSource::Camera,
                ..Default::default()
            },
        )
        .await
        .is_ok();

    if camera_published {
        let cam_stop = Arc::clone(&stop_camera);
        let cam_frames = Arc::clone(&frames);
        let cam_events = events.clone();
        let cam_cancel = Arc::clone(&cancelled);
        camera_task = Some(tokio::task::spawn_blocking(move || {
            let ready_events = cam_events.clone();
            let result = capture_camera_loop(video_source, &cam_stop, &cam_frames, move || {
                let _ = ready_events.send(UiEvent::CameraReady);
            });
            if result.is_err() && !cam_stop.load(Ordering::Acquire) && !cam_cancel.load(Ordering::Acquire)
            {
                let _ = cam_events.send(UiEvent::CameraUnavailable);
            }
        }));
    } else {
        let _ = events.send(UiEvent::CameraUnavailable);
    }

    let mut agent_identity: Option<String> = None;
    let mut agent_name = String::new();
    let mut remote_video_task: Option<JoinHandle<()>> = None;

    // Check participants already in the room before we finished connecting.
    for (identity, participant) in room.remote_participants() {
        if is_agent_participant(&participant.attributes()) {
            agent_identity = Some(identity.to_string());
            agent_name = participant.name();
            let _ = events.send(UiEvent::AgentJoined {
                name: agent_name.clone(),
            });
            break;
        }
    }

    let cleanup = |stop_camera: &AtomicBool,
                   remote_video_task: &mut Option<JoinHandle<()>>| {
        stop_camera.store(true, Ordering::Release);
        stop_video_task(remote_video_task);
    };

    loop {
        tokio::select! {
            command = commands.recv() => {
                match command {
                    Some(CallCommand::SendDocument(jpeg)) => {
                        let Some(target) = agent_identity.clone() else {
                            let _ = events.send(UiEvent::DocumentSendFailed);
                            continue;
                        };
                        let options = SendByteOptions::new_with_topic(FILE_TOPIC)
                            .with_mime_type("image/jpeg")
                            .with_name(DOCUMENT_FILENAME)
                            .with_destination_identity(target);
                        match room.local_participant().send_bytes(jpeg, options).await {
                            Ok(_) => {
                                let _ = events.send(UiEvent::DocumentSent);
                            }
                            Err(_) => {
                                let _ = events.send(UiEvent::DocumentSendFailed);
                            }
                        }
                    }
                    Some(CallCommand::End) | None => {
                        cleanup(&stop_camera, &mut remote_video_task);
                        let _ = room.close().await;
                        if let Some(task) = camera_task.take() {
                            let _ = task.await;
                        }
                        if !cancelled.load(Ordering::Acquire) {
                            let _ = events.send(UiEvent::Finished(CallOutcome::finished(
                                agent_identity.is_some(),
                                None,
                            )));
                        }
                        return;
                    }
                }
            }
            event = room_events.recv() => {
                match event {
                    Some(RoomEvent::Connected { participants_with_tracks }) => {
                        for (participant, pubs) in participants_with_tracks {
                            if is_agent_participant(&participant.attributes()) {
                                agent_identity = Some(participant.identity().to_string());
                                agent_name = participant.name();
                                let _ = events.send(UiEvent::AgentJoined {
                                    name: agent_name.clone(),
                                });
                                for publication in pubs {
                                    if publication.kind() == TrackKind::Video && !publication.is_muted() {
                                        if let Some(RemoteTrack::Video(track)) = publication.track() {
                                            stop_video_task(&mut remote_video_task);
                                            remote_video_task = Some(spawn_remote_video_task(
                                                track,
                                                Arc::clone(&frames),
                                            ));
                                            let _ = events.send(UiEvent::AgentVideoState { visible: true });
                                        }
                                    }
                                }
                            }
                        }
                    }
                    Some(RoomEvent::ParticipantConnected(participant))
                    | Some(RoomEvent::ParticipantActive(participant)) => {
                        if is_agent_participant(&participant.attributes()) {
                            let id = participant.identity().to_string();
                            let name = participant.name();
                            let is_new = agent_identity.as_deref() != Some(id.as_str());
                            agent_identity = Some(id);
                            agent_name = name.clone();
                            if is_new {
                                let _ = events.send(UiEvent::AgentJoined { name });
                            }
                        }
                    }
                    Some(RoomEvent::ParticipantAttributesChanged { participant, .. }) => {
                        if let livekit::prelude::Participant::Remote(remote) = participant {
                            if is_agent_participant(&remote.attributes()) {
                                let id = remote.identity().to_string();
                                let name = remote.name();
                                let is_new = agent_identity.as_deref() != Some(id.as_str());
                                agent_identity = Some(id);
                                agent_name = name.clone();
                                if is_new {
                                    let _ = events.send(UiEvent::AgentJoined { name });
                                }
                            }
                        }
                    }
                    Some(RoomEvent::ParticipantNameChanged { participant, name, .. }) => {
                        if agent_identity.as_deref() == Some(participant.identity().as_str()) {
                            agent_name = name.clone();
                            let _ = events.send(UiEvent::ConnectionBadge {
                                name,
                                badge: ConnectionBadge::Connected,
                            });
                        }
                    }
                    Some(RoomEvent::ParticipantDisconnected(participant))
                        if agent_identity.as_deref() == Some(participant.identity().as_str()) =>
                    {
                        cleanup(&stop_camera, &mut remote_video_task);
                        let _ = room.close().await;
                        if let Some(task) = camera_task.take() {
                            let _ = task.await;
                        }
                        if !cancelled.load(Ordering::Acquire) {
                            let _ = events.send(UiEvent::Finished(CallOutcome::finished(true, None)));
                        }
                        return;
                    }
                    Some(RoomEvent::TrackSubscribed {
                        track: RemoteTrack::Video(track),
                        publication,
                        participant,
                    }) if is_agent_participant(&participant.attributes()) => {
                        let id = participant.identity().to_string();
                        if agent_identity.as_deref() != Some(id.as_str()) {
                            agent_identity = Some(id);
                            agent_name = participant.name();
                            let _ = events.send(UiEvent::AgentJoined {
                                name: agent_name.clone(),
                            });
                        }
                        stop_video_task(&mut remote_video_task);
                        let visible = !publication.is_muted();
                        remote_video_task = Some(spawn_remote_video_task(track, Arc::clone(&frames)));
                        let _ = events.send(UiEvent::AgentVideoState { visible });
                    }
                    Some(RoomEvent::TrackUnsubscribed {
                        track: RemoteTrack::Video(_),
                        participant,
                        ..
                    }) if agent_identity.as_deref() == Some(participant.identity().as_str()) => {
                        stop_video_task(&mut remote_video_task);
                        lock_frames(&frames).remote = None;
                        let _ = events.send(UiEvent::AgentVideoState { visible: false });
                    }
                    Some(RoomEvent::TrackMuted { participant, publication })
                        if agent_identity.as_deref() == Some(participant.identity().as_str())
                            && publication.kind() == TrackKind::Video =>
                    {
                        let _ = events.send(UiEvent::AgentVideoState { visible: false });
                    }
                    Some(RoomEvent::TrackUnmuted { participant, publication })
                        if agent_identity.as_deref() == Some(participant.identity().as_str())
                            && publication.kind() == TrackKind::Video =>
                    {
                        let _ = events.send(UiEvent::AgentVideoState { visible: true });
                    }
                    Some(RoomEvent::Reconnecting) => {
                        let _ = events.send(UiEvent::ConnectionBadge {
                            name: "Restoring your call".to_owned(),
                            badge: ConnectionBadge::Reconnecting,
                        });
                    }
                    Some(RoomEvent::Reconnected) => {
                        if agent_identity.is_some() {
                            let _ = events.send(UiEvent::ConnectionBadge {
                                name: if agent_name.is_empty() {
                                    "Agent".to_owned()
                                } else {
                                    agent_name.clone()
                                },
                                badge: ConnectionBadge::Connected,
                            });
                        } else {
                            let _ = events.send(UiEvent::ConnectionBadge {
                                name: "Waiting for an agent".to_owned(),
                                badge: ConnectionBadge::Connecting,
                            });
                        }
                    }
                    Some(RoomEvent::Disconnected { .. }) | None => {
                        cleanup(&stop_camera, &mut remote_video_task);
                        if let Some(task) = camera_task.take() {
                            let _ = task.await;
                        }
                        if !cancelled.load(Ordering::Acquire) {
                            let _ = events.send(UiEvent::Finished(CallOutcome::finished(
                                agent_identity.is_some(),
                                Some("Connection lost. Please try again.".to_owned()),
                            )));
                        }
                        return;
                    }
                    Some(_) => {}
                }
            }
        }
    }
}

fn load_waiting_ads() -> Vec<gtk::gdk::Texture> {
    let mut ads = Vec::new();
    for bytes in [AD_COCA_COLA, AD_EUROSTAR, AD_MCDONALDS] {
        if let Some(texture) = decode_embedded_image(bytes) {
            ads.push(texture);
        }
    }
    ads
}

fn build_home_screen() -> (gtk::Box, gtk::Button) {
    let home = gtk::Box::new(gtk::Orientation::Vertical, 0);
    home.add_css_class("home-screen");
    home.set_hexpand(true);
    home.set_vexpand(true);

    // Top spacer + brand lockup
    let top_area = gtk::Box::new(gtk::Orientation::Vertical, 0);
    top_area.set_vexpand(true);
    top_area.set_valign(gtk::Align::Center);
    top_area.set_halign(gtk::Align::Center);

    let lockup = gtk::Box::new(gtk::Orientation::Horizontal, 16);
    lockup.add_css_class("lockup");
    lockup.set_halign(gtk::Align::Center);
    lockup.set_valign(gtk::Align::Center);

    let brand = gtk::Label::new(Some("Demo"));
    brand.add_css_class("lockup-brand");
    lockup.append(&brand);

    let divider = gtk::Box::new(gtk::Orientation::Vertical, 0);
    divider.add_css_class("lockup-divider");
    divider.set_valign(gtk::Align::Center);
    lockup.append(&divider);

    if let Some(logo_tex) = decode_embedded_image(LOGO_PNG) {
        let logo = gtk::Picture::for_paintable(&logo_tex);
        logo.set_can_shrink(true);
        logo.set_keep_aspect_ratio(true);
        logo.set_size_request(140, 56);
        lockup.append(&logo);
    } else {
        let fallback = gtk::Label::new(Some("HelpBox"));
        fallback.add_css_class("lockup-brand");
        lockup.append(&fallback);
    }

    top_area.append(&lockup);
    home.append(&top_area);

    let title = gtk::Label::new(Some("NEED HELP?"));
    title.add_css_class("home-title");
    title.set_margin_bottom(24);
    home.append(&title);

    let guide_button = gtk::Button::new();
    guide_button.add_css_class("home-guide");
    guide_button.set_halign(gtk::Align::Center);
    guide_button.set_valign(gtk::Align::End);
    guide_button.set_can_focus(false);

    let guide_box = gtk::Box::new(gtk::Orientation::Vertical, 4);
    guide_box.set_halign(gtk::Align::Center);
    let guide_title = gtk::Label::new(Some("Call an agent"));
    guide_title.add_css_class("home-guide-title");
    let guide_sub = gtk::Label::new(Some("Press the button below"));
    guide_sub.add_css_class("home-guide-sub");
    let chevron = make_chevron(64, 54, ChevronTone::Blue);
    chevron.set_margin_top(6);
    guide_box.append(&guide_title);
    guide_box.append(&guide_sub);
    guide_box.append(&chevron);
    guide_button.set_child(Some(&guide_box));

    home.append(&guide_button);
    (home, guide_button)
}

fn build_window(app: &gtk::Application, client: Client, api_url: String, fullscreen: bool) {
    let provider = gtk::CssProvider::new();
    provider.load_from_data(KIOSK_CSS);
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
        .default_width(1024)
        .default_height(700)
        .build();
    window.add_css_class("kiosk-window");

    let shell = gtk::Box::new(gtk::Orientation::Vertical, 0);
    shell.add_css_class("kiosk-shell");
    shell.set_hexpand(true);
    shell.set_vexpand(true);

    let device_frame = gtk::Box::new(gtk::Orientation::Vertical, 0);
    device_frame.add_css_class("device-frame");
    device_frame.set_hexpand(true);
    device_frame.set_vexpand(true);

    // Top bezel
    let bezel_top = gtk::Box::new(gtk::Orientation::Horizontal, 0);
    bezel_top.add_css_class("bezel-top");
    bezel_top.set_halign(gtk::Align::Center);
    bezel_top.set_valign(gtk::Align::Center);
    bezel_top.append(&make_camera_lens());
    device_frame.append(&bezel_top);

    // Screen stack
    let stack = gtk::Stack::new();
    stack.add_css_class("kiosk-screen");
    stack.set_hexpand(true);
    stack.set_vexpand(true);
    stack.set_transition_type(gtk::StackTransitionType::Crossfade);
    stack.set_transition_duration(180);

    // 1. Home screen
    let (home_screen, guide_button) = build_home_screen();
    stack.add_named(&home_screen, Some("home"));

    // 2. Call screen
    let call_screen = gtk::Box::new(gtk::Orientation::Vertical, 14);
    call_screen.add_css_class("call-screen");
    call_screen.set_hexpand(true);
    call_screen.set_vexpand(true);

    let panels = gtk::Box::new(gtk::Orientation::Horizontal, 16);
    panels.set_hexpand(true);
    panels.set_vexpand(true);

    // Agent panel (wider)
    let agent_panel = gtk::Box::new(gtk::Orientation::Vertical, 0);
    agent_panel.add_css_class("panel-card");
    agent_panel.set_hexpand(true);
    agent_panel.set_vexpand(true);

    let agent_stage_stack = gtk::Stack::new();
    agent_stage_stack.add_css_class("media-stage");
    agent_stage_stack.set_hexpand(true);
    agent_stage_stack.set_vexpand(true);

    let ads = load_waiting_ads();
    let ad_picture = gtk::Picture::new();
    ad_picture.set_can_shrink(true);
    ad_picture.set_keep_aspect_ratio(true);
    ad_picture.set_margin_top(12);
    ad_picture.set_margin_bottom(12);
    ad_picture.set_margin_start(12);
    ad_picture.set_margin_end(12);
    if let Some(first_ad) = ads.first() {
        ad_picture.set_paintable(Some(first_ad));
    }
    agent_stage_stack.add_named(&ad_picture, Some("ad"));

    let remote_box = gtk::Box::new(gtk::Orientation::Vertical, 0);
    remote_box.add_css_class("media-stage-dark");
    remote_box.set_hexpand(true);
    remote_box.set_vexpand(true);
    let remote_picture = gtk::Picture::new();
    remote_picture.set_can_shrink(true);
    remote_picture.set_keep_aspect_ratio(true);
    remote_picture.set_hexpand(true);
    remote_picture.set_vexpand(true);
    remote_box.append(&remote_picture);
    agent_stage_stack.add_named(&remote_box, Some("video"));

    let audio_only_box = gtk::Box::new(gtk::Orientation::Vertical, 0);
    audio_only_box.set_halign(gtk::Align::Center);
    audio_only_box.set_valign(gtk::Align::Center);
    let audio_only_label = gtk::Label::new(Some("●  Agent camera off"));
    audio_only_label.add_css_class("audio-only-pill");
    audio_only_box.append(&audio_only_label);
    agent_stage_stack.add_named(&audio_only_box, Some("audio-only"));

    agent_panel.append(&agent_stage_stack);

    let agent_status_bar = gtk::Box::new(gtk::Orientation::Horizontal, 12);
    agent_status_bar.add_css_class("status-bar");
    agent_status_bar.set_halign(gtk::Align::Center);
    let agent_name_label = gtk::Label::new(Some("Waiting for an agent"));
    agent_name_label.add_css_class("agent-name");
    agent_name_label.set_ellipsize(gtk::pango::EllipsizeMode::End);
    let agent_badge_label = gtk::Label::new(Some("Connecting"));
    agent_badge_label.add_css_class("badge");
    agent_status_bar.append(&agent_name_label);
    agent_status_bar.append(&agent_badge_label);
    agent_panel.append(&agent_status_bar);

    // Self preview panel
    let self_panel = gtk::Box::new(gtk::Orientation::Vertical, 0);
    self_panel.add_css_class("panel-card");
    self_panel.set_size_request(250, -1);
    self_panel.set_vexpand(true);

    let local_stage_stack = gtk::Stack::new();
    local_stage_stack.add_css_class("media-stage");
    local_stage_stack.set_hexpand(true);
    local_stage_stack.set_vexpand(true);

    let local_msg_box = gtk::Box::new(gtk::Orientation::Vertical, 0);
    local_msg_box.set_halign(gtk::Align::Center);
    local_msg_box.set_valign(gtk::Align::Center);
    let local_status_label = gtk::Label::new(Some("Starting camera…"));
    local_status_label.add_css_class("camera-message");
    local_status_label.set_wrap(true);
    local_status_label.set_justify(gtk::Justification::Center);
    local_msg_box.append(&local_status_label);
    local_stage_stack.add_named(&local_msg_box, Some("message"));

    let local_video_box = gtk::Box::new(gtk::Orientation::Vertical, 0);
    local_video_box.add_css_class("media-stage-dark");
    local_video_box.set_hexpand(true);
    local_video_box.set_vexpand(true);
    let local_picture = gtk::Picture::new();
    local_picture.set_can_shrink(true);
    local_picture.set_keep_aspect_ratio(true);
    local_picture.set_hexpand(true);
    local_picture.set_vexpand(true);
    local_video_box.append(&local_picture);
    local_stage_stack.add_named(&local_video_box, Some("video"));

    self_panel.append(&local_stage_stack);

    let self_status_bar = gtk::Box::new(gtk::Orientation::Horizontal, 8);
    self_status_bar.add_css_class("status-bar");
    self_status_bar.set_halign(gtk::Align::Center);
    let self_title = gtk::Label::new(Some("Your video"));
    self_title.add_css_class("self-title");
    let self_status_badge = gtk::Label::new(Some("Connected"));
    self_status_badge.add_css_class("badge");
    self_status_badge.add_css_class("badge-online");
    self_status_badge.set_visible(false);
    let mic_badge = gtk::Label::new(Some("Mic off"));
    mic_badge.add_css_class("badge");
    mic_badge.add_css_class("badge-warn");
    mic_badge.set_visible(false);
    self_status_bar.append(&self_title);
    self_status_bar.append(&self_status_badge);
    self_status_bar.append(&mic_badge);
    self_panel.append(&self_status_bar);

    panels.append(&agent_panel);
    panels.append(&self_panel);
    call_screen.append(&panels);

    // Bottom hint dock pointing at the hardware button
    let hint_dock = gtk::Box::new(gtk::Orientation::Horizontal, 16);
    hint_dock.add_css_class("hint-dock");
    hint_dock.set_halign(gtk::Align::Center);
    hint_dock.set_valign(gtk::Align::End);

    let hint_tap_label = gtk::Label::new(Some("Press to cancel call"));
    hint_tap_label.add_css_class("hint-text");
    hint_tap_label.set_halign(gtk::Align::End);
    let hint_arrow = make_chevron(42, 42, ChevronTone::Red);
    let hint_hold_label = gtk::Label::new(None);
    hint_hold_label.add_css_class("hint-text");
    hint_hold_label.add_css_class("hint-text-muted");
    hint_hold_label.set_halign(gtk::Align::Start);
    hint_hold_label.set_visible(false);

    hint_dock.append(&hint_tap_label);
    hint_dock.append(&hint_arrow);
    hint_dock.append(&hint_hold_label);
    call_screen.append(&hint_dock);
    stack.add_named(&call_screen, Some("call"));

    // 3. Scan screen
    let scan_screen = gtk::Box::new(gtk::Orientation::Vertical, 14);
    scan_screen.add_css_class("scan-screen");
    scan_screen.set_hexpand(true);
    scan_screen.set_vexpand(true);

    let scan_heading = gtk::Label::new(Some("Fit the whole document in the frame"));
    scan_heading.add_css_class("scan-heading");
    scan_screen.append(&scan_heading);

    let scan_stage_stack = gtk::Stack::new();
    scan_stage_stack.add_css_class("scan-stage");
    scan_stage_stack.set_hexpand(true);
    scan_stage_stack.set_vexpand(true);

    let viewfinder_picture = gtk::Picture::new();
    viewfinder_picture.set_can_shrink(true);
    viewfinder_picture.set_keep_aspect_ratio(true);
    viewfinder_picture.set_hexpand(true);
    viewfinder_picture.set_vexpand(true);
    scan_stage_stack.add_named(&viewfinder_picture, Some("viewfinder"));

    let review_picture = gtk::Picture::new();
    review_picture.set_can_shrink(true);
    review_picture.set_keep_aspect_ratio(true);
    review_picture.set_hexpand(true);
    review_picture.set_vexpand(true);
    scan_stage_stack.add_named(&review_picture, Some("review"));

    scan_screen.append(&scan_stage_stack);

    let scan_notice = gtk::Label::new(Some("Press to capture · Hold to cancel"));
    scan_notice.add_css_class("scan-notice");
    scan_notice.set_halign(gtk::Align::Center);
    scan_screen.append(&scan_notice);
    stack.add_named(&scan_screen, Some("scan"));

    // 4. Result / Farewell screen
    let result_screen = gtk::Box::new(gtk::Orientation::Vertical, 0);
    result_screen.add_css_class("result-screen");
    result_screen.set_hexpand(true);
    result_screen.set_vexpand(true);

    let farewell_card = gtk::Box::new(gtk::Orientation::Vertical, 12);
    farewell_card.add_css_class("farewell-card");
    farewell_card.set_halign(gtk::Align::Center);
    farewell_card.set_valign(gtk::Align::Center);
    let result_title = gtk::Label::new(Some("Call ended."));
    result_title.add_css_class("farewell-title");
    let result_detail = gtk::Label::new(Some("Have a great day"));
    result_detail.add_css_class("farewell-detail");
    result_detail.set_wrap(true);
    result_detail.set_justify(gtk::Justification::Center);
    result_detail.set_max_width_chars(44);
    farewell_card.append(&result_title);
    farewell_card.append(&result_detail);
    result_screen.append(&farewell_card);
    stack.add_named(&result_screen, Some("result"));

    device_frame.append(&stack);

    // Bottom bezel with speaker grilles and tactile hardware button
    let bezel_bottom = gtk::Box::new(gtk::Orientation::Horizontal, 24);
    bezel_bottom.add_css_class("bezel-bottom");
    bezel_bottom.set_halign(gtk::Align::Fill);
    bezel_bottom.set_valign(gtk::Align::Center);

    let left_grille_wrap = gtk::Box::new(gtk::Orientation::Horizontal, 0);
    left_grille_wrap.set_hexpand(true);
    left_grille_wrap.set_halign(gtk::Align::Center);
    left_grille_wrap.append(&make_speaker_grille());

    let hardware_button = gtk::Button::new();
    hardware_button.add_css_class("hardware-button");
    hardware_button.set_halign(gtk::Align::Center);
    hardware_button.set_valign(gtk::Align::Center);
    hardware_button.update_property(&[gtk::accessible::Property::Label("Call an agent")]);

    let hardware_icon = gtk::DrawingArea::new();
    hardware_icon.set_content_width(44);
    hardware_icon.set_content_height(44);
    hardware_icon.set_halign(gtk::Align::Center);
    hardware_icon.set_valign(gtk::Align::Center);
    hardware_button.set_child(Some(&hardware_icon));

    let right_grille_wrap = gtk::Box::new(gtk::Orientation::Horizontal, 0);
    right_grille_wrap.set_hexpand(true);
    right_grille_wrap.set_halign(gtk::Align::Center);
    right_grille_wrap.append(&make_speaker_grille());

    bezel_bottom.append(&left_grille_wrap);
    bezel_bottom.append(&hardware_button);
    bezel_bottom.append(&right_grille_wrap);
    device_frame.append(&bezel_bottom);

    shell.append(&device_frame);
    window.set_child(Some(&shell));

    let state = Rc::new(AppState {
        stack,
        agent_stage_stack,
        ad_picture,
        remote_picture,
        agent_name_label,
        agent_badge_label,
        local_stage_stack,
        local_picture,
        local_status_label,
        self_status_badge,
        mic_badge,
        hint_dock,
        hint_tap_label,
        hint_arrow,
        hint_hold_label,
        scan_heading,
        scan_stage_stack,
        viewfinder_picture,
        review_picture,
        scan_notice,
        farewell_card,
        result_title,
        result_detail,
        hardware_button: hardware_button.clone(),
        hardware_icon: hardware_icon.clone(),
        icon_state: Cell::new(BezelIcon::Call),
        screen: Cell::new(Screen::Home),
        active: RefCell::new(None),
        reset_timer: RefCell::new(None),
        hold_timer: RefCell::new(None),
        pressed_at: Cell::new(None),
        ads,
        ad_index: Cell::new(0),
        client,
        api_url,
    });

    // Draw the active icon inside the hardware button.
    let icon_weak: Weak<AppState> = Rc::downgrade(&state);
    hardware_icon.set_draw_func(move |_, cr, w, h| {
        let icon = icon_weak
            .upgrade()
            .map_or(BezelIcon::Call, |s| s.icon_state.get());
        draw_bezel_icon(cr, f64::from(w), f64::from(h), icon);
    });

    // Home guide dock starts a call on click.
    let weak: Weak<AppState> = Rc::downgrade(&state);
    guide_button.connect_clicked(move |_| {
        if let Some(state) = weak.upgrade() {
            state.start_call();
        }
    });

    // Mouse / touchscreen press-and-hold on the hardware button.
    let click = gtk::GestureClick::new();
    click.set_propagation_phase(gtk::PropagationPhase::Capture);
    let weak_press: Weak<AppState> = Rc::downgrade(&state);
    click.connect_pressed(move |_, _, _, _| {
        if let Some(state) = weak_press.upgrade() {
            state.on_button_press();
        }
    });
    let weak_release: Weak<AppState> = Rc::downgrade(&state);
    click.connect_released(move |_, _, _, _| {
        if let Some(state) = weak_release.upgrade() {
            state.on_button_release();
        }
    });
    let weak_cancel: Weak<AppState> = Rc::downgrade(&state);
    click.connect_stopped(move |_| {
        if let Some(state) = weak_cancel.upgrade() {
            state.reset_press();
        }
    });
    hardware_button.add_controller(click);

    // Keyboard support: Space / Enter operate bezel button (with hold support),
    // Esc cancels document scan, F11 toggles fullscreen, Ctrl+Q quits cleanly.
    let key_ctrl = gtk::EventControllerKey::new();
    let weak_kp: Weak<AppState> = Rc::downgrade(&state);
    let win_weak = window.downgrade();
    let key_held_down = Rc::new(Cell::new(false));
    let key_held_press = Rc::clone(&key_held_down);
    key_ctrl.connect_key_pressed(move |_, key, _, modifier| {
        if modifier.contains(gtk::gdk::ModifierType::CONTROL_MASK)
            && matches!(key, gtk::gdk::Key::q | gtk::gdk::Key::Q)
        {
            if let Some(win) = win_weak.upgrade() {
                win.close();
            }
            return glib::Propagation::Stop;
        }
        if key == gtk::gdk::Key::F11 {
            if let Some(win) = win_weak.upgrade() {
                if win.is_fullscreen() {
                    win.unfullscreen();
                } else {
                    win.fullscreen();
                }
            }
            return glib::Propagation::Stop;
        }
        if key == gtk::gdk::Key::Escape {
            if let Some(state) = weak_kp.upgrade() {
                if matches!(state.screen.get(), Screen::ScanViewfinder | Screen::ScanReview) {
                    state.cancel_scan();
                    return glib::Propagation::Stop;
                }
            }
        }
        if matches!(key, gtk::gdk::Key::space | gtk::gdk::Key::Return | gtk::gdk::Key::KP_Enter) {
            if !key_held_press.get() {
                key_held_press.set(true);
                if let Some(state) = weak_kp.upgrade() {
                    state.on_button_press();
                }
            }
            return glib::Propagation::Stop;
        }
        glib::Propagation::Proceed
    });
    let weak_kr: Weak<AppState> = Rc::downgrade(&state);
    let key_held_release = Rc::clone(&key_held_down);
    key_ctrl.connect_key_released(move |_, key, _, _| {
        if matches!(key, gtk::gdk::Key::space | gtk::gdk::Key::Return | gtk::gdk::Key::KP_Enter)
            && key_held_release.get()
        {
            key_held_release.set(false);
            if let Some(state) = weak_kr.upgrade() {
                state.on_button_release();
            }
        }
    });
    window.add_controller(key_ctrl);

    // Rotate waiting ads every 6 seconds while waiting for an agent.
    let ad_weak: Weak<AppState> = Rc::downgrade(&state);
    glib::timeout_add_local(AD_ROTATION_INTERVAL, move || {
        let Some(state) = ad_weak.upgrade() else {
            return glib::ControlFlow::Break;
        };
        state.rotate_ad();
        glib::ControlFlow::Continue
    });

    // Cleanly stop any active call & camera pipeline when closing the window.
    let close_weak: Weak<AppState> = Rc::downgrade(&state);
    window.connect_close_request(move |_| {
        if let Some(state) = close_weak.upgrade() {
            state.cancel_reset_timer();
            state.reset_press();
            state.end_call(true);
        }
        glib::Propagation::Proceed
    });

    state.set_screen(Screen::Home);
    if fullscreen {
        window.fullscreen();
    }
    window.present();
    hardware_button.grab_focus();
}

pub fn run(client: Client, api_url: String, fullscreen: bool) -> Result<(), Box<dyn Error>> {
    let app = gtk::Application::builder()
        .application_id("live.helpbox.kiosk")
        .flags(gtk::gio::ApplicationFlags::NON_UNIQUE)
        .build();
    app.connect_activate(move |app| build_window(app, client.clone(), api_url.clone(), fullscreen));
    app.run_with_args(&["helpbox-embedded"]);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    #[test]
    fn maps_screens_to_expected_bezel_button_state() {
        assert_eq!(
            button_appearance(Screen::Home),
            (BezelIcon::Call, false, "Call an agent")
        );
        assert_eq!(
            button_appearance(Screen::Call),
            (BezelIcon::Hangup, true, "End call")
        );
        assert_eq!(
            button_appearance(Screen::ScanViewfinder),
            (BezelIcon::Scan, false, "Capture document")
        );
        assert_eq!(
            button_appearance(Screen::ScanReview),
            (BezelIcon::Send, false, "Send document")
        );
        assert_eq!(
            button_appearance(Screen::Result),
            (BezelIcon::Call, false, "Call an agent")
        );
    }

    #[test]
    fn formats_call_outcomes_matching_web_kiosk() {
        assert_eq!(
            CallOutcome::finished(true, None),
            CallOutcome {
                is_error: false,
                title: "Call ended.",
                detail: "Have a great day".to_owned(),
            }
        );
        assert_eq!(
            CallOutcome::finished(false, None),
            CallOutcome {
                is_error: false,
                title: "Call cancelled.",
                detail: "Press the button to call again.".to_owned(),
            }
        );
        assert_eq!(
            CallOutcome::finished(false, Some("No network".to_owned())).title,
            "Unable to connect"
        );
        assert_eq!(
            CallOutcome::finished(true, Some("Dropped".to_owned())).title,
            "Call interrupted"
        );
    }

    #[test]
    fn detects_agent_role_attribute() {
        let mut attrs = HashMap::new();
        assert!(!is_agent_participant(&attrs));
        attrs.insert("role".to_owned(), "passenger".to_owned());
        assert!(!is_agent_participant(&attrs));
        attrs.insert("role".to_owned(), "agent".to_owned());
        assert!(is_agent_participant(&attrs));
    }

    #[test]
    fn kiosk_css_parses_without_warnings() {
        if gtk::init().is_ok() {
            let provider = gtk::CssProvider::new();
            let errors: Rc<RefCell<Vec<String>>> = Rc::new(RefCell::new(Vec::new()));
            let errors_cb = Rc::clone(&errors);
            provider.connect_parsing_error(move |_, section, err| {
                errors_cb
                    .borrow_mut()
                    .push(format!("{}: {err}", section.start_location().lines()));
            });
            provider.load_from_data(KIOSK_CSS);
            assert!(
                errors.borrow().is_empty(),
                "GTK CSS parsing errors: {:?}",
                errors.borrow()
            );
        }
    }
}
