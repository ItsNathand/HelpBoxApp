# HelpBox

HelpBox has three unbranded core apps and a matching set of apps for each integration. All apps share one npm workspace and lockfile.

```text
client/                         Core customer screens
staff/                          Core staff screens
backend/                        Core token API entry point
shared/
  frontend/                     App/session lifecycle, media, invites, translations,
                                base styles, public assets, Vite config, Worker proxy
  backend/                      Token API implementation and Vite config
  protocol/                     Room names, invitation parsing, session validation
integrations/
  sncf/
    config.ts                   Branding, paired URLs, room prefix
    public/                     Assets shared by SNCF apps
    client/                     Customer app configuration and theme
    staff/                      Staff app configuration
    backend/                    sncf-backend deployment
  via/                          Same layout as SNCF
    config.ts
    public/
    client/
    staff/
    backend/
tests/                          Protocol, API, translations, proxy, browser tests
```

React components use PascalCase filenames; hooks and utilities use kebab-case. Each deployable app owns its package manifest, entry point, and Cloudflare configuration. Integration package and Worker names use `<integration>-<role>` consistently. The core customer and staff apps own their respective screens; the shared layer owns behavior used by both.

## Install and develop

Use Node 26.12 or a supported Node 22/24 version listed in `package.json`. From the repository root:

```sh
npm ci
npm run dev --workspace backend
# Separate terminals:
npm run dev --workspace client
npm run dev --workspace staff
```

Set `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in `backend/.dev.vars` for local calls. Core customer/staff apps run at `http://127.0.0.1:4182` and `http://127.0.0.1:4183`. They proxy `/token` to `http://127.0.0.1:8787`; use `HELPBOX_BACKEND_URL` if the backend listens elsewhere.

Run an integration with the corresponding workspace commands, e.g. `sncf-backend`, `sncf-client`, and `sncf-staff`. Its local backend secrets belong in `integrations/sncf/backend/.dev.vars`. Run one customer/staff pair at a time because they share local ports. Production invitation URLs come from the integration's `config.ts`; development uses local URLs. `VITE_CLIENT_URL` and `VITE_AGENT_URL` can override either origin.

## Verify

```sh
npm run check                   # Tests, all nine builds/typechecks, frontend deploy dry runs
npx playwright install chromium # Once, for browser tests
npm run test:browser            # Layout, assets, translations, invalid inputs, API failure recovery
HELPBOX_LIVE_TESTS=1 npm run test:browser
```

The last command makes temporary calls through the existing SNCF and VIA token APIs and verifies customer/staff room joining, real video, microphone controls, invite links, and leaving calls. It requires network access. The ordinary browser suite runs locally without a LiveKit service.

## Shared code and integration customization

The shared app shell and session controller handle call requests, validation, cancellation, retry, and navigation. Shared call components handle the LiveKit lifecycle, media controls, video tracks, invitation copying/sharing, and audio playback. Core apps only compose their welcome and call screens. Both backends instantiate the same token API factory, using the same room codec as their frontends.

An integration's `config.ts` defines branding, paired URLs, and room prefix once. Its customer app can add assistance links, waiting content, document prompts, layout options, and typed translation overrides. Staff inherits the shared branding directly. Missing translations come from the shared English/French/Polish catalog. Integration themes only contain differences from the core styles.

Assets are assembled in order: common `shared/frontend/public/`, integration `public/`, then app `public/`. Later files override earlier files at the same path. Development and production use the same order. Fonts and icons are stored once; SNCF and VIA logos are stored once per integration.

To add an integration, copy an existing integration directory, update its package and Worker names, domains, branding, URLs, and room prefix, and add its three app paths to the root `workspaces` list. Keep that list explicit: Cloudflare's workspace detection does not reliably recognize nested wildcard entries. Run `npm install --package-lock-only`, configure backend secrets, and run the checks above. Keep reusable behavior in `shared/` and customer/staff screen behavior in the respective core app.

## Cloudflare

| Worker | Repository build root | Domain |
| --- | --- | --- |
| `sncf-client` | `/integrations/sncf/client` | `sncf.helpbox.live` |
| `sncf-staff` | `/integrations/sncf/staff` | `staff.sncf.helpbox.live` |
| `sncf-backend` | `/integrations/sncf/backend` | Private service binding |
| `via-client` | `/integrations/via/client` | `via.helpbox.live` |
| `via-staff` | `/integrations/via/staff` | `staff-via.helpbox.live` |
| `via-backend` | `/integrations/via/backend` | Private service binding |

SNCF Workers Builds install/build with `npm ci --prefix ../../.. && npm run build`. Frontends deploy with `npx wrangler deploy --config wrangler.jsonc`; backends use `npm run deploy` through the Cloudflare CLI. Build watch paths include the integration, relevant core app, shared code, TypeScript settings, and root package manifests. Build roots and watch paths are Cloudflare dashboard/API settings, separate from the source deployment configuration.

Deploy any integration directly with `npm run deploy --workspace <integration>-<role>`. Existing public Worker names, domains, service bindings, and room prefixes are preserved. The core backend builds as `helpbox-backend` for independent use; it is not deployed by the integration deployment commands.
