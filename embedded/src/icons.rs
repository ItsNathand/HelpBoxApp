use gtk::cairo::{Context, LineCap, LineJoin};
use gtk::prelude::*;
use gtk4 as gtk;
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BezelIcon {
    Call,
    Hangup,
    Scan,
    Send,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChevronTone {
    Blue,
    Red,
}

pub fn draw_soft_chevron(cr: &Context, width: f64, height: f64, tone: ChevronTone) {
    let size = width.min(height);
    if size <= 0.0 {
        return;
    }
    let scale = size / 148.0;
    let ox = (width - size) / 2.0;
    let oy = (height - size) / 2.0;

    cr.save().ok();
    cr.translate(ox, oy);
    cr.scale(scale, scale);

    // Match embedded/src/soft-chevron*.svg geometry with soft rounded strokes.
    cr.set_line_cap(LineCap::Round);
    cr.set_line_join(LineJoin::Round);

    match tone {
        ChevronTone::Blue => {
            cr.set_source_rgb(0.357, 0.541, 0.843); // #5b8ad7
        }
        ChevronTone::Red => {
            cr.set_source_rgb(0.929, 0.110, 0.141); // #ed1c24
        }
    }

    cr.set_line_width(29.0);
    cr.move_to(34.0, 54.0);
    cr.line_to(74.0, 94.0);
    cr.line_to(114.0, 54.0);
    let _ = cr.stroke();

    // Subtle soft highlight mimicking the SVG inner shadow.
    cr.set_source_rgba(1.0, 1.0, 1.0, match tone {
        ChevronTone::Blue => 0.32,
        ChevronTone::Red => 0.22,
    });
    cr.set_line_width(8.0);
    cr.move_to(36.0, 49.0);
    cr.line_to(74.0, 87.0);
    cr.line_to(112.0, 49.0);
    let _ = cr.stroke();

    cr.restore().ok();
}

pub fn make_chevron(width: i32, height: i32, tone: ChevronTone) -> gtk::DrawingArea {
    let area = gtk::DrawingArea::new();
    area.set_content_width(width);
    area.set_content_height(height);
    area.set_halign(gtk::Align::Center);
    area.set_valign(gtk::Align::Center);
    area.set_draw_func(move |_, cr, w, h| {
        draw_soft_chevron(cr, f64::from(w), f64::from(h), tone);
    });
    area
}

pub fn draw_bezel_icon(cr: &Context, width: f64, height: f64, icon: BezelIcon) {
    let size = width.min(height);
    if size <= 0.0 {
        return;
    }
    let ox = (width - size) / 2.0;
    let oy = (height - size) / 2.0;

    cr.save().ok();
    cr.translate(ox, oy);
    cr.set_source_rgb(1.0, 1.0, 1.0);
    cr.set_line_cap(LineCap::Round);
    cr.set_line_join(LineJoin::Round);

    match icon {
        BezelIcon::Call | BezelIcon::Hangup => {
            let scale = size / 24.0;
            cr.scale(scale, scale);
            if icon == BezelIcon::Hangup {
                cr.translate(12.0, 12.0);
                cr.rotate(135.0_f64.to_radians());
                cr.translate(-12.0, -12.0);
            }
            // Filled phone handset matching embedded/src/index.html SVG path.
            cr.move_to(6.6, 10.8);
            cr.curve_to(8.1, 13.8, 10.2, 15.9, 13.2, 17.4);
            cr.line_to(15.4, 15.2);
            cr.curve_to(15.7, 14.9, 16.1, 14.85, 16.4, 14.96);
            cr.curve_to(17.5, 15.32, 18.7, 15.5, 20.0, 15.5);
            cr.curve_to(20.55, 15.5, 21.0, 15.95, 21.0, 16.5);
            cr.line_to(21.0, 20.0);
            cr.curve_to(21.0, 20.55, 20.55, 21.0, 20.0, 21.0);
            cr.curve_to(10.6, 21.0, 3.0, 13.4, 3.0, 4.0);
            cr.curve_to(3.0, 3.45, 3.45, 3.0, 4.0, 3.0);
            cr.line_to(7.5, 3.0);
            cr.curve_to(8.05, 3.0, 8.5, 3.45, 8.5, 4.0);
            cr.curve_to(8.5, 5.25, 8.7, 6.45, 9.05, 7.6);
            cr.curve_to(9.16, 7.9, 9.08, 8.3, 8.8, 8.6);
            cr.close_path();
            let _ = cr.fill();
        }
        BezelIcon::Scan => {
            let scale = size / 24.0;
            cr.scale(scale, scale);
            cr.set_line_width(2.0);
            // Viewfinder corners.
            cr.move_to(3.0, 8.0);
            cr.line_to(3.0, 5.0);
            cr.curve_to(3.0, 3.8, 3.8, 3.0, 5.0, 3.0);
            cr.line_to(8.0, 3.0);

            cr.move_to(16.0, 3.0);
            cr.line_to(19.0, 3.0);
            cr.curve_to(20.2, 3.0, 21.0, 3.8, 21.0, 5.0);
            cr.line_to(21.0, 8.0);

            cr.move_to(21.0, 16.0);
            cr.line_to(21.0, 19.0);
            cr.curve_to(21.0, 20.2, 20.2, 21.0, 19.0, 21.0);
            cr.line_to(16.0, 21.0);

            cr.move_to(8.0, 21.0);
            cr.line_to(5.0, 21.0);
            cr.curve_to(3.8, 21.0, 3.0, 20.2, 3.0, 19.0);
            cr.line_to(3.0, 16.0);
            let _ = cr.stroke();

            // Lens circle.
            cr.arc(12.0, 12.0, 4.0, 0.0, 2.0 * PI);
            let _ = cr.stroke();
        }
        BezelIcon::Send => {
            let scale = size / 24.0;
            cr.scale(scale, scale);
            cr.set_line_width(2.6);
            cr.move_to(4.0, 12.5);
            cr.line_to(9.5, 18.0);
            cr.line_to(20.0, 6.0);
            let _ = cr.stroke();
        }
    }

    cr.restore().ok();
}

pub fn make_camera_lens() -> gtk::DrawingArea {
    let area = gtk::DrawingArea::new();
    area.set_content_width(64);
    area.set_content_height(26);
    area.set_halign(gtk::Align::Center);
    area.set_valign(gtk::Align::Center);
    area.set_draw_func(|_, cr, w, h| {
        let cx = f64::from(w) / 2.0;
        let cy = f64::from(h) / 2.0;
        let r = 9.0;

        // Outer bezel ring.
        cr.arc(cx, cy, r + 2.0, 0.0, 2.0 * PI);
        cr.set_source_rgba(1.0, 1.0, 1.0, 0.16);
        let _ = cr.fill();

        // Dark lens housing.
        cr.arc(cx, cy, r, 0.0, 2.0 * PI);
        cr.set_source_rgb(0.03, 0.04, 0.07);
        let _ = cr.fill();

        // Subtle glass iris.
        cr.arc(cx, cy, r * 0.6, 0.0, 2.0 * PI);
        cr.set_source_rgb(0.14, 0.21, 0.36);
        let _ = cr.fill();

        // Inner aperture.
        cr.arc(cx, cy, r * 0.28, 0.0, 2.0 * PI);
        cr.set_source_rgb(0.02, 0.03, 0.06);
        let _ = cr.fill();

        // Specular glint.
        cr.arc(cx - r * 0.22, cy - r * 0.28, r * 0.16, 0.0, 2.0 * PI);
        cr.set_source_rgba(0.80, 0.86, 1.0, 0.85);
        let _ = cr.fill();

        // Green status LED beside the lens.
        let led_x = cx + 22.0;
        cr.arc(led_x, cy, 4.5, 0.0, 2.0 * PI);
        cr.set_source_rgba(0.32, 1.0, 0.78, 0.28);
        let _ = cr.fill();
        cr.arc(led_x, cy, 2.5, 0.0, 2.0 * PI);
        cr.set_source_rgb(0.44, 0.93, 0.74); // #71edbd
        let _ = cr.fill();
    });
    area
}

pub fn make_speaker_grille() -> gtk::DrawingArea {
    let area = gtk::DrawingArea::new();
    area.set_content_width(148);
    area.set_content_height(36);
    area.set_valign(gtk::Align::Center);
    area.set_draw_func(|_, cr, w, h| {
        let cols = 12;
        let rows = 3;
        let step_x = f64::from(w) / f64::from(cols + 1);
        let step_y = f64::from(h) / f64::from(rows + 1);
        let cx = f64::from(w) / 2.0;
        let cy = f64::from(h) / 2.0;
        for row in 0..rows {
            for col in 0..cols {
                let x = step_x * f64::from(col + 1);
                let y = step_y * f64::from(row + 1);
                let dx = (x - cx) / cx;
                let dy = (y - cy) / cy;
                let dist = (dx * dx + dy * dy).sqrt();
                if dist > 0.96 {
                    continue;
                }
                let alpha = (1.0 - dist * 0.75).clamp(0.15, 0.78);
                cr.arc(x, y, 2.1, 0.0, 2.0 * PI);
                cr.set_source_rgba(0.01, 0.02, 0.03, alpha);
                let _ = cr.fill();
                cr.arc(x, y + 0.9, 1.4, 0.0, PI);
                cr.set_source_rgba(1.0, 1.0, 1.0, alpha * 0.14);
                let _ = cr.fill();
            }
        }
    });
    area
}
