# HelpBox embedded kiosk client

The passenger kiosk uses GTK 4.6 or newer. It connects to the Box API and uses the LiveKit Rust SDK for audio, video, and document transfers. GStreamer captures webcam video.

The build embeds `shared/kiosk.css` and the waiting ads in `shared/ads/`. Rebuild after changing either.

## Debian 12 / 13 setup

Install build dependencies:

```sh
sudo apt update
sudo apt install build-essential pkg-config libgtk-4-dev \
  libgstreamer1.0-dev libgstreamer-plugins-base1.0-dev \
  gstreamer1.0-plugins-base gstreamer1.0-plugins-good
```

LiveKit also needs clang 21 or newer. If your release has an older one, install it from [apt.llvm.org](https://apt.llvm.org) and set `CC=clang-21 CXX=clang++-21` when building.

Optional: install `libva-dev` on x86_64 for VA-API hardware video encoding/decoding.

Install runtime dependencies (especially on minimal Debian installs):

```sh
sudo apt install ca-certificates libgtk-4-1 gstreamer1.0-plugins-base \
  gstreamer1.0-plugins-good webp-pixbuf-loader pipewire-pulse v4l-utils
```

- `ca-certificates` provides TLS root certificates for `rustls-tls-native-roots`.
- `webp-pixbuf-loader` enables the WebP waiting ads (without it, the PNG ad still displays safely).
- `pipewire-pulse` (or `pulseaudio`) provides microphone capture and echo-cancelled speaker playout.
- Ensure the kiosk user can access the camera and audio devices (`sudo usermod -aG video,audio "$USER"` if not using a seat manager like `systemd-logind`).

## Build and run

From `embedded/`:

```sh
cargo build --release --locked
./target/release/helpbox-embedded --kiosk
```

Or launch in a window for desktop testing:

```sh
./target/release/helpbox-embedded --windowed
```

Useful options:

- `HELPBOX_BOX_API_URL` overrides the default Box API (`https://box.demo.helpbox.live`).
- `--kiosk` launches fullscreen; `--windowed` launches in a normal window.
- `--help` / `--version` print CLI usage and version.

### Controls

- **Call an agent:** tap **Call an agent** or press `Space` or `Enter`.
- **End or cancel call:** short-press the red button.
- **Scan a document:** once an agent is connected and the camera is active, hold the call button for at least 0.8 seconds (the ring turns green when ready) and release. Short-press to capture, short-press again to send as JPEG over LiveKit (`helpbox-files`), or hold (or press `Esc`) to cancel.
- **Admin shortcuts:** `F11` toggles fullscreen; `Ctrl+Q` exits cleanly.

If the camera or microphone is unavailable on a device, the kiosk degrades gracefully instead of aborting the call (showing **Camera off** or **Mic off**).

## Command-line mode

Without arguments, the app creates one passenger call session through the Box API and writes the returned `id`, LiveKit `url`, and short-lived `token` as JSON to stdout:

```sh
cargo run --release --locked
```

Each successful request creates a fresh session; do not retry automatically after a timeout, since the server may already have created a call. Keep stdout in memory and never log or persist the token.

## Tests

Run from the repository root:

```sh
npm --prefix cloud run test:embedded
```

Or from `embedded/`:

```sh
cargo test --locked
```

The tests use local mocks, validate GTK CSS parsing when a display is available, test pixel/JPEG media helpers, and never call the live Box endpoint.
