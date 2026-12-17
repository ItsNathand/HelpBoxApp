# HelpBox embedded kiosk client

Run the fullscreen passenger interface from this directory with Firefox installed and the cloud dependencies available.

```sh
npm ci --prefix ../cloud  # once per checkout
cargo run --locked -- --kiosk
```

Rust serves the UI on a random loopback port and opens a dedicated Firefox profile. Keep the cloud dependencies in place because the server reads the LiveKit browser SDK at startup. Use `--serve` instead of `--kiosk` to print the local URL and open it in a browser of your choice.

Press the blue bezel button to call, then allow camera and microphone access. Press again to hang up. Once connected, hold the button for at least 0.8 seconds and release to scan a document. Press to capture and press again to send, or hold to cancel. The agent can see live video during review. Enter and Space also operate the focused button.

For a local browser test, run `cargo build --locked` followed by `node tests/kiosk.mjs` with Playwright Chromium installed. The test uses simulated devices, a mock Box API and a simulated LiveKit room.

## Command-line mode

Without arguments the Rust app creates one passenger call session through the box API:

```sh
cargo run --release
```

It sends an empty `POST` to `https://box.demo.helpbox.live/calls` and writes the returned `id`, LiveKit `url`, and short-lived `token` as JSON to stdout. The caller can pass the URL and token directly to its LiveKit SDK. Errors go to stderr and return a non-zero exit code.

Set `HELPBOX_BOX_API_URL` to override the API base URL for testing. Each successful request creates a fresh session; do not retry automatically after a timeout, since the server may already have created a call. Keep stdout in memory and never log or persist the token.

Run `npm --prefix cloud run test:embedded` from the repository root (or `cargo test --locked` here). The tests use a local mock API and never call the live box endpoint.
