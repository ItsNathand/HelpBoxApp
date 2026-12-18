# HelpBox embedded kiosk client

The passenger kiosk is a native GTK 4 application. It connects to the Box API and uses the LiveKit Rust SDK for calls; GStreamer provides camera capture. Firefox and the web client's JavaScript dependencies are not needed for `--kiosk`.

On Debian, install the native build and camera dependencies:

```sh
sudo apt install build-essential pkg-config libgtk-4-dev libgstreamer1.0-dev \
  libgstreamer-plugins-base1.0-dev gstreamer1.0-plugins-good
```

Build and launch the fullscreen kiosk:

```sh
cargo build --locked
cargo run --locked -- --kiosk
```

The kiosk connects to `https://box.demo.helpbox.live` by default. Set `HELPBOX_BOX_API_URL` to use another Box API. The call UI currently supports native microphone and camera calls, live video preview, and agent video. Document scanning and file transfer have not yet been ported from the browser kiosk.

Use `--serve` to run the legacy browser kiosk during development. For its local browser test, run `cargo build --locked` followed by `node tests/kiosk.mjs` with Playwright Chromium installed.

Without arguments, the app creates one passenger call session through the Box API and writes the returned `id`, LiveKit `url`, and short-lived `token` as JSON to stdout:

```sh
cargo run --release
```

Each successful request creates a fresh session; do not retry automatically after a timeout, since the server may already have created a call. Keep stdout in memory and never log or persist the token.

Run `npm --prefix ../cloud run test:embedded` from the repository root (or `cargo test --locked` here). The tests use a local mock API and never call the live Box endpoint.
