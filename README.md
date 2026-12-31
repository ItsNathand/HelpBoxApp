# HelpBox

Simple layout:

- `cloud/clients/webclient/`: passenger screens and the core Worker proxy.
- `cloud/clients/staffclient/`: staff screens, with the ringtone in `assets/`.
- `cloud/clients/shared/`: code and base styles both apps use (calls, session, languages, icons), and the Vite helper.
- `cloud/clients/boxclient/`: physical box API client.
- `cloud/backend/`: token API implementation, the server code every site runs (`src/sites/`), deployment configuration, and Supabase migrations and emails.
- `embedded/`: Rust kiosk client for creating a call through the box API.
- `cloud/integrations/sncf/`, `cloud/integrations/via/`, and `cloud/integrations/demo/`: brand configuration for the shared apps, which have the same features on every site.
- `cloud/integrations/beta/`: Demo at `beta.helpbox.live`, for trying out features. It shares Demo's calls and staff.
- `cloud/tests/`: API, room, translation, proxy, and browser checks.

Common frontend modules live in `cloud/clients/shared/src/`; the room and language utilities there are also used by the backend. A module only one app uses belongs in that app's folder. Shared images, fonts, and the design every site uses live in `cloud/integrations/shared/`. Each brand keeps its themes and public files under `cloud/integrations/<brand>/assets/`. Vite serves common and selected brand assets at `/assets/`.

The GTK stylesheet lives in `embedded/shared/kiosk.css`. The kiosk embeds its waiting ads from `embedded/shared/ads/`.

From the repository root:

```sh
npm ci --prefix cloud
npm --prefix cloud run dev --workspace backend
npm --prefix cloud run dev --workspace client
npm --prefix cloud run dev --workspace staff
```

Run those dev commands in separate terminals. Customer/staff ports are 4182/4183; `/token` proxies to port 8787 or `HELPBOX_BACKEND_URL`. Put `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `SUPABASE_URL`, and `SUPABASE_SECRET_KEY` in `cloud/backend/.dev.vars`. The backend exposes `/health/supabase` to check the Supabase REST API connection. Keep the Supabase key server-side.

During a call the agent can write a recap for the passenger, one step per line. It appears on the passenger's call-ended screen and is not saved anywhere else.

Use the `backend` workspace for the shared backend used by the core apps. Each integration workspace contains only its brand configuration, its assets, and one Cloudflare Worker that serves the shared client/staff apps and its configured backend. Staff sign-in uses Supabase email/password authentication; create staff accounts in Supabase Auth. Demo runs at `demo.helpbox.live` with staff at `staff.demo.helpbox.live`.

`npm --prefix cloud run check` runs lint, automated tests, workspace builds and typechecks, and frontend deployment dry runs. `npm --prefix cloud run test:browser` checks layout, assets, translations, invitations, the staff desk, and error recovery. The same tests run for Demo, SNCF, and Via. Set `SITE=sncf` and run a file with `node --test` to check one site. Use `HELPBOX_LIVE_TESTS=1 npm --prefix cloud run test:browser` for real LiveKit calls.

For focused testing, run `npm --prefix cloud run test:cloud` for cloud unit and browser checks, `npm --prefix cloud run test:embedded` for the Rust client tests, or `npm --prefix cloud run test:all` for both. The embedded tests use a local mock API and do not create real calls.

GitHub Actions runs all of these tests on every pull request: see `.github/workflows/tests.yml`.

Run the fullscreen native Rust kiosk with `cargo run --release --locked --manifest-path embedded/Cargo.toml -- --kiosk` (or `--windowed` for desktop testing). See [embedded](embedded/README.md) for Debian dependencies and setup.

Run the command-line client with `cargo run --release --manifest-path embedded/Cargo.toml`. It prints the call response as JSON; the short-lived token is on stdout, so keep it in memory and out of logs.

Deploy an integration from the repository root with `npm --prefix cloud run deploy --workspace <integration>-integration`. Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` as Worker secrets for each integration Worker. Frontend source remains shared in `cloud/clients/`; integration build outputs live under `cloud/integrations/<integration>/dist/`.
