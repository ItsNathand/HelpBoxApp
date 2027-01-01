# HelpBox

Read the [philosophy](PHILOSOPHY.md) before changing the code.

Simple layout:

- `cloud/clients/webclient/`: passenger screens.
- `cloud/clients/staffclient/`: staff screens, with the ringtone in `assets/`.
- `cloud/clients/shared/`: code and base styles both apps use (calls, session, languages, icons), and the Vite setup of every site.
- `cloud/clients/boxclient/`: physical box API client.
- `cloud/backend/`: the server code every site runs, and Supabase migrations and emails.
- `embedded/`: Rust kiosk client for creating a call through the box API.
- `cloud/integrations/sncf/`, `cloud/integrations/via/`, and `cloud/integrations/demo/`: the settings and brand files of each site. They all run the same apps.
- `cloud/integrations/beta/`: Demo at `beta.helpbox.live`, for trying out features. It shares Demo's calls and staff. Only Beta has the call recap (`recap: true` in its `config.ts`).
- `cloud/tests/`: API, room, translation, proxy, and browser checks.

Common modules live in `cloud/clients/shared/src/`; the room and language utilities there are also used by the backend. A module only one app uses belongs in that app's folder. Shared images, fonts, and the design every site uses live in `cloud/integrations/shared/`. Each brand keeps its themes and public files under `cloud/integrations/<brand>/assets/`. Vite serves common and selected brand assets at `/assets/`.

The GTK stylesheet lives in `embedded/shared/kiosk.css`. The kiosk embeds its waiting ads from `embedded/shared/ads/`.

From the repository root:

```sh
npm ci --prefix cloud
npm --prefix cloud run dev --workspace demo-integration
```

This runs the site's passenger app on port 4182, its staff app on port 4183 and its API. Use `sncf-integration`, `via-integration` or `beta-integration` for another site. Put `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `SUPABASE_URL`, and `SUPABASE_SECRET_KEY` in `cloud/backend/.dev.vars`. With the real keys, local calls appear in the live queue of that site. Keep the Supabase key server-side. `/health/supabase` checks the Supabase REST API connection.

On Beta, the agent can write a recap for the passenger during a call, one step per line. It appears on the passenger's call-ended screen and is not saved anywhere else.

Each integration workspace contains only its settings, its assets, and one Cloudflare Worker that serves both apps and their API. Staff sign-in uses Supabase email/password authentication, always through the site's own API (`/staff-session` and `/staff-password`); create staff accounts in Supabase Auth. Demo runs at `demo.helpbox.live` with staff at `staff.demo.helpbox.live`.

`npm --prefix cloud run check` runs lint, automated tests, typechecks, builds, and deployment dry runs. `npm --prefix cloud run test:browser` checks layout, assets, translations, invitations, the staff desk, and error recovery. The same tests run for Demo, SNCF, Via, and Beta. Set `SITE=sncf` and run a file with `node --test` to check one site. Use `HELPBOX_LIVE_TESTS=1 npm --prefix cloud run test:browser` for real LiveKit calls.

For focused testing, run `npm --prefix cloud run test:cloud` for cloud unit and browser checks, `npm --prefix cloud run test:embedded` for the Rust client tests, or `npm --prefix cloud run test:all` for both. The embedded tests use a local mock API and do not create real calls.

## Branches

Each site deploys from the branch with its name, so each one is updated on its own:

| Branch | Updates |
| --- | --- |
| one per new feature, such as `via-database` | Nothing. Made from `beta`, and merged back into it when ready |
| `beta` | beta.helpbox.live. New features are tried here first |
| `main` | Nothing. The shared code that is ready for every site |
| `demo`, `sncf`, `via` | That site only |

To update a site, merge `main` into its branch and push. Every branch holds the same code at different moments: what makes a site different goes in its folder in `cloud/integrations/`, not in changes made only on its branch. The branch of a site is set in Cloudflare (its Worker, Settings, Builds, production branch).

## Tests and deployment

GitHub Actions runs all of these tests on every pull request and on every push to these branches: see `.github/workflows/tests.yml`.

Run the fullscreen native Rust kiosk with `cargo run --release --locked --manifest-path embedded/Cargo.toml -- --kiosk` (or `--windowed` for desktop testing). See [embedded](embedded/README.md) for Debian dependencies and setup.

Run the command-line client with `cargo run --release --manifest-path embedded/Cargo.toml`. It prints the call response as JSON; the short-lived token is on stdout, so keep it in memory and out of logs.

To deploy an integration by hand, use its branch and run, from the repository root, `npm --prefix cloud run deploy --workspace <integration>-integration`. Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `SUPABASE_SECRET_KEY` as Worker secrets for each integration Worker. Frontend source remains shared in `cloud/clients/`; integration build outputs live under `cloud/integrations/<integration>/dist/`.
