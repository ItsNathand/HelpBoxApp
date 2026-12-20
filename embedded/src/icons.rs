use gtk4::cairo::{Context, LineCap, LineJoin};
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BezelIcon {
    Call,
    Hangup,
    Scan,
    Send,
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
