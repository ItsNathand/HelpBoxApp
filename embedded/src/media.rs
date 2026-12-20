use gstreamer as gst;
use gstreamer::prelude::*;
use gstreamer_app as gst_app;
use gstreamer_video as gst_video;
use gtk::gdk;
use gtk::gdk_pixbuf::{Colorspace, Pixbuf};
use gtk::glib;
use gtk4 as gtk;
use livekit::webrtc::{
    video_frame::{I420Buffer, VideoBuffer, VideoFrame, VideoRotation},
    video_source::{native::NativeVideoSource, RtcVideoSource},
};
use std::error::Error;
use std::io::Cursor;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};

pub const CAPTURE_WIDTH: u32 = 640;
pub const CAPTURE_HEIGHT: u32 = 480;

/// Packed RGB888 image ready for GTK rendering or JPEG encoding.
#[derive(Clone)]
pub struct RgbFrame {
    pub width: u32,
    pub height: u32,
    pub pixels: Vec<u8>,
}

impl RgbFrame {
    pub fn to_texture(&self) -> gdk::MemoryTexture {
        let stride = self.width as usize * 3;
        let bytes = glib::Bytes::from(&self.pixels);
        gdk::MemoryTexture::new(
            self.width as i32,
            self.height as i32,
            gdk::MemoryFormat::R8g8b8,
            &bytes,
            stride,
        )
    }

    pub fn to_mirrored_texture(&self) -> gdk::MemoryTexture {
        let mirrored = mirror_rgb_horizontal(self.width, self.height, &self.pixels);
        let stride = self.width as usize * 3;
        let bytes = glib::Bytes::from_owned(mirrored);
        gdk::MemoryTexture::new(
            self.width as i32,
            self.height as i32,
            gdk::MemoryFormat::R8g8b8,
            &bytes,
            stride,
        )
    }

    pub fn encode_jpeg(&self, quality: u8) -> Result<Vec<u8>, Box<dyn Error + Send + Sync>> {
        let expected = self.width as usize * self.height as usize * 3;
        if self.pixels.len() < expected {
            return Err("captured frame buffer is incomplete".into());
        }
        let bytes = glib::Bytes::from(&self.pixels[..expected]);
        let pixbuf = Pixbuf::from_bytes(
            &bytes,
            Colorspace::Rgb,
            false,
            8,
            self.width as i32,
            self.height as i32,
            self.width as i32 * 3,
        );
        let q = quality.clamp(1, 100).to_string();
        let data = pixbuf.save_to_bufferv("jpeg", &[("quality", q.as_str())])?;
        Ok(data)
    }
}

#[derive(Default)]
pub struct VideoFrames {
    pub local: Option<RgbFrame>,
    pub remote: Option<RgbFrame>,
    /// Most recent un-mirrored camera frame, kept for document scanning.
    pub latest_local: Option<RgbFrame>,
}

pub fn lock_frames(frames: &Mutex<VideoFrames>) -> std::sync::MutexGuard<'_, VideoFrames> {
    frames.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Decodes an embedded image asset (PNG, JPEG, or WebP if the system has a loader).
/// Returns `None` gracefully when an optional format decoder (such as WebP on
/// minimal Debian installs) is not present.
pub fn decode_embedded_image(bytes: &'static [u8]) -> Option<gdk::Texture> {
    if let Ok(texture) = gdk::Texture::from_bytes(&glib::Bytes::from_static(bytes)) {
        return Some(texture);
    }
    let pixbuf = Pixbuf::from_read(Cursor::new(bytes)).ok()?;
    Some(gdk::Texture::for_pixbuf(&pixbuf))
}

pub fn mirror_rgb_horizontal(width: u32, height: u32, rgb: &[u8]) -> Vec<u8> {
    let w = width as usize;
    let h = height as usize;
    let row_len = w * 3;
    let mut out = vec![0u8; h * row_len];
    for y in 0..h {
        let row_start = y * row_len;
        if row_start + row_len > rgb.len() {
            break;
        }
        for x in 0..w {
            let src = row_start + (w - 1 - x) * 3;
            let dst = row_start + x * 3;
            out[dst..dst + 3].copy_from_slice(&rgb[src..src + 3]);
        }
    }
    out
}

/// Converts a packed RGB888 buffer (with arbitrary stride/offset) into a tight
/// RGB888 buffer and an I420Buffer suitable for LiveKit WebRTC capture.
pub fn rgb_to_tight_and_i420(
    width: u32,
    height: u32,
    stride: usize,
    offset: usize,
    rgb: &[u8],
) -> Option<(RgbFrame, I420Buffer)> {
    let w = width as usize;
    let h = height as usize;
    if w == 0 || h == 0 || stride < w * 3 {
        return None;
    }
    let last_row_end = offset.checked_add(stride.checked_mul(h.saturating_sub(1))?)?.checked_add(w * 3)?;
    if last_row_end > rgb.len() {
        return None;
    }

    let mut tight = vec![0u8; w * h * 3];
    let mut yuv = I420Buffer::new(width, height);
    let (ys, us, vs) = yuv.strides();
    let (y_plane, u_plane, v_plane) = yuv.data_mut();
    let ys = ys as usize;
    let us = us as usize;
    let vs = vs as usize;

    for y in 0..h {
        let src_row = offset + y * stride;
        let dst_row = y * w * 3;
        tight[dst_row..dst_row + w * 3].copy_from_slice(&rgb[src_row..src_row + w * 3]);

        let uv_row = y / 2;
        for x in 0..w {
            let i = src_row + x * 3;
            let r = rgb[i] as i32;
            let g = rgb[i + 1] as i32;
            let b = rgb[i + 2] as i32;
            y_plane[y * ys + x] = (((66 * r + 129 * g + 25 * b + 128) >> 8) + 16).clamp(16, 235) as u8;
            if y % 2 == 0 && x % 2 == 0 {
                let uv_x = x / 2;
                let u_idx = uv_row * us + uv_x;
                let v_idx = uv_row * vs + uv_x;
                if u_idx < u_plane.len() && v_idx < v_plane.len() {
                    u_plane[u_idx] =
                        (((-38 * r - 74 * g + 112 * b + 128) >> 8) + 128).clamp(16, 240) as u8;
                    v_plane[v_idx] =
                        (((112 * r - 94 * g - 18 * b + 128) >> 8) + 128).clamp(16, 240) as u8;
                }
            }
        }
    }

    Some((
        RgbFrame {
            width,
            height,
            pixels: tight,
        },
        yuv,
    ))
}

/// Converts a LiveKit remote I420 video frame to packed RGB888.
pub fn remote_frame_to_rgb<B: AsRef<dyn VideoBuffer>>(frame: &VideoFrame<B>) -> Option<RgbFrame> {
    let buffer = frame.buffer.as_ref().as_i420()?;
    let width = buffer.width();
    let height = buffer.height();
    let w = width as usize;
    let h = height as usize;
    if w == 0 || h == 0 {
        return None;
    }
    let (stride_y, stride_u, stride_v) = buffer.strides();
    let (y_plane, u_plane, v_plane) = buffer.data();
    let sy = stride_y as usize;
    let su = stride_u as usize;
    let sv = stride_v as usize;

    let mut rgb = vec![0u8; w * h * 3];
    for y in 0..h {
        let uv_y = y / 2;
        for x in 0..w {
            let y_idx = y.checked_mul(sy)?.checked_add(x)?;
            let uv_x = x / 2;
            let u_idx = uv_y.checked_mul(su)?.checked_add(uv_x)?;
            let v_idx = uv_y.checked_mul(sv)?.checked_add(uv_x)?;
            let yy = (*y_plane.get(y_idx)? as i32 - 16).max(0);
            let uu = *u_plane.get(u_idx)? as i32 - 128;
            let vv = *v_plane.get(v_idx)? as i32 - 128;
            let i = (y * w + x) * 3;
            rgb[i] = ((298 * yy + 409 * vv + 128) >> 8).clamp(0, 255) as u8;
            rgb[i + 1] = ((298 * yy - 100 * uu - 208 * vv + 128) >> 8).clamp(0, 255) as u8;
            rgb[i + 2] = ((298 * yy + 516 * uu + 128) >> 8).clamp(0, 255) as u8;
        }
    }
    Some(RgbFrame {
        width,
        height,
        pixels: rgb,
    })
}

/// Ensures the GStreamer pipeline always returns to `State::Null` so V4L2 camera
/// devices on Debian are released cleanly even on error or early return.
struct PipelineGuard(gst::Pipeline);

impl Drop for PipelineGuard {
    fn drop(&mut self) {
        let _ = self.0.set_state(gst::State::Null);
    }
}

/// Captures webcam frames through GStreamer, pushes them to LiveKit, and places
/// the latest frame into the shared UI mailbox.
///
/// Uses `videoconvert ! videoscale ! videorate` so cameras on Debian that only
/// advertise e.g. YUYV/NV12 or 30fps negotiate reliably without failing.
pub fn capture_camera_loop(
    source: NativeVideoSource,
    stop: &AtomicBool,
    frames: &Mutex<VideoFrames>,
    on_ready: impl FnOnce(),
) -> Result<(), Box<dyn Error + Send + Sync>> {
    gst::init()?;
    let pipeline_desc = format!(
        "autovideosrc ! videoconvert ! videoscale ! videorate ! \
         video/x-raw,format=RGB,width={CAPTURE_WIDTH},height={CAPTURE_HEIGHT},framerate=20/1 ! \
         appsink name=framesink max-buffers=1 drop=true sync=false"
    );
    let pipeline = gst::parse::launch(&pipeline_desc)?
        .downcast::<gst::Pipeline>()
        .map_err(|_| "camera pipeline is not a GStreamer pipeline")?;
    let sink = pipeline
        .by_name("framesink")
        .ok_or("camera pipeline has no frame sink")?
        .downcast::<gst_app::AppSink>()
        .map_err(|_| "camera pipeline sink has an invalid type")?;
    let bus = pipeline.bus();

    let guard = PipelineGuard(pipeline);
    guard.0.set_state(gst::State::Playing)?;

    let mut ready_fired = false;
    let mut on_ready = Some(on_ready);

    while !stop.load(Ordering::Acquire) {
        if let Some(bus) = &bus {
            while let Some(msg) = bus.pop() {
                match msg.view() {
                    gst::MessageView::Error(err) => {
                        return Err(format!("{}", err.error()).into());
                    }
                    gst::MessageView::Eos(_) => {
                        return Err("camera stream ended".into());
                    }
                    _ => {}
                }
            }
        }

        let Some(sample) = sink.try_pull_sample(gst::ClockTime::from_mseconds(80)) else {
            continue;
        };
        let caps = sample.caps().ok_or("camera produced a frame without caps")?;
        let info = gst_video::VideoInfo::from_caps(caps)?;
        let buffer = sample.buffer().ok_or("camera produced an empty frame")?;
        let map = buffer.map_readable()?;

        let Some((tight, yuv)) = rgb_to_tight_and_i420(
            info.width(),
            info.height(),
            info.stride()[0] as usize,
            info.offset()[0] as usize,
            map.as_slice(),
        ) else {
            continue;
        };

        source.capture_frame(&VideoFrame::new(VideoRotation::VideoRotation0, yuv));

        if !ready_fired {
            ready_fired = true;
            if let Some(cb) = on_ready.take() {
                cb();
            }
        }

        let mut mailbox = lock_frames(frames);
        mailbox.latest_local = Some(tight.clone());
        mailbox.local = Some(tight);
    }

    drop(guard);
    Ok(())
}

/// Helper to create a `NativeVideoSource` matching our capture resolution.
pub fn new_video_source() -> (NativeVideoSource, RtcVideoSource) {
    let source = NativeVideoSource::new(
        livekit::webrtc::video_source::VideoResolution {
            width: CAPTURE_WIDTH,
            height: CAPTURE_HEIGHT,
        },
        false,
    );
    let rtc = RtcVideoSource::Native(source.clone());
    (source, rtc)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mirrors_rgb_rows_horizontally() {
        let rgb = vec![
            1, 2, 3, 4, 5, 6, // row 0: px0=(1,2,3), px1=(4,5,6)
            7, 8, 9, 10, 11, 12, // row 1: px0=(7,8,9), px1=(10,11,12)
        ];
        let mirrored = mirror_rgb_horizontal(2, 2, &rgb);
        assert_eq!(
            mirrored,
            vec![4, 5, 6, 1, 2, 3, 10, 11, 12, 7, 8, 9]
        );
    }

    #[test]
    fn converts_padded_rgb_stride_to_tight_and_i420() {
        // 2x2 image with stride=8 (2 padding bytes per row) and offset=2.
        let mut src = vec![0u8; 2 + 8 + 6];
        // Row 0: red, green
        src[2..8].copy_from_slice(&[255, 0, 0, 0, 255, 0]);
        // Row 1: blue, white
        src[10..16].copy_from_slice(&[0, 0, 255, 255, 255, 255]);

        let (tight, yuv) = rgb_to_tight_and_i420(2, 2, 8, 2, &src).unwrap();
        assert_eq!(tight.width, 2);
        assert_eq!(tight.height, 2);
        assert_eq!(
            tight.pixels,
            vec![255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]
        );
        assert_eq!(yuv.width(), 2);
        assert_eq!(yuv.height(), 2);

        // Ensure remote roundtrip produces valid RGB of identical size.
        let roundtrip = remote_frame_to_rgb(&VideoFrame::new(VideoRotation::VideoRotation0, yuv))
            .unwrap();
        assert_eq!(roundtrip.width, 2);
        assert_eq!(roundtrip.height, 2);
        assert_eq!(roundtrip.pixels.len(), 12);
    }

    #[test]
    fn rejects_truncated_rgb_buffer() {
        assert!(rgb_to_tight_and_i420(4, 4, 12, 0, &[0u8; 10]).is_none());
        assert!(rgb_to_tight_and_i420(0, 4, 0, 0, &[]).is_none());
    }

    #[test]
    fn encodes_rgb_frame_to_jpeg() {
        let frame = RgbFrame {
            width: 8,
            height: 8,
            pixels: vec![128u8; 8 * 8 * 3],
        };
        let jpeg = frame.encode_jpeg(92).unwrap();
        assert!(jpeg.starts_with(&[0xff, 0xd8, 0xff])); // JPEG SOI marker
        assert!(jpeg.ends_with(&[0xff, 0xd9])); // JPEG EOI marker
    }

    #[test]
    fn decodes_embedded_png_logo() {
        let png = include_bytes!("../../cloud/clients/webclient/public/assets/helpbox-logo.png");
        let texture = decode_embedded_image(png);
        assert!(texture.is_some());
    }
}
