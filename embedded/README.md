# HelpBox embedded kiosk client

This Rust command-line app creates one passenger call session through the box API:

```sh
cargo run --release
```

It sends an empty `POST` to `https://box.demo.helpbox.live/calls` and writes the returned `id`, LiveKit `url`, and short-lived `token` as JSON to stdout. The caller can pass the URL and token directly to its LiveKit SDK. Errors go to stderr and return a non-zero exit code.

Set `HELPBOX_BOX_API_URL` to override the API base URL for testing. Each successful request creates a fresh session; do not retry automatically after a timeout, since the server may already have created a call. Keep stdout in memory and never log or persist the token.

Run `npm --prefix cloud run test:embedded` from the repository root (or `cargo test --locked` here). The tests use a local mock API and never call the live box endpoint.
