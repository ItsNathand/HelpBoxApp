# HelpBox

`client/` and `staff/` are the unbranded core apps. They own the call flow, LiveKit connection, camera/microphone controls, invitations, translations, and base styles. Integrations import their entry points instead of copying their implementations.

```text
client/                         Core customer app
staff/                          Core staff app
frontend/                       Shared integration contract and Vite configuration
backend/                        Existing shared SNCF token API (sncf-backend)
integrations/
  client-integrations/
    sncf-client/                SNCF customer app
    via-client/                 VIA customer app
  staff-integrations/
    sncf-staff/                 SNCF staff app
    via-staff/                  VIA staff app
  backend-integrations/
    via-backend/                Existing VIA token API
```

## Develop and verify

From the repository root:

```sh
npm ci
npm run dev --workspace client
# In another terminal:
npm run dev --workspace staff
```

The client listens on `http://127.0.0.1:4182`; staff listens on `http://127.0.0.1:4183`. Start the existing token API separately from `backend/` using its README. Both frontend development servers proxy `/token` to `http://127.0.0.1:8787`; set `HELPBOX_BACKEND_URL` to use another backend address. Backend dependencies remain separate from the frontend workspace.

Run an integration with `npm run dev --workspace sncf-client` and `npm run dev --workspace sncf-staff` (or `via-client` and `via-staff`). Run one client/staff pair at a time because they use the same local ports. VIA must use the VIA backend: its room prefix is deliberately different from SNCF's.

`npm run build` builds and typechecks all six frontends. `npm run check` also performs Wrangler deployment dry runs for the four integrations. The root `package-lock.json` is the authoritative frontend lockfile. `npm ci` also works from an integration directory through npm workspaces.

## Integration ownership

Each integration owns `config.ts`, optional translation overrides in `labels.ts`, `public/` assets, optional `theme.css`, its HTML metadata, and `wrangler.jsonc`. Its `main.tsx` imports the appropriate core app. There are no integration copies of `App`, `Call`, URL handling, or Worker proxy logic.

The configuration supports branding, room prefixes, localized assistance links, waiting images/links, and document reminders. Translation overrides inherit all missing keys from the core locale. `VITE_CLIENT_URL` and `VITE_AGENT_URL` override invitation origins when needed; development defaults to the local app pair. Production URLs come from each integration's configuration.

To add an integration, copy a matching integration folder, give its package and Worker unique names, and set its branding, paired URLs, room prefix, backend service, and domains. Its backend must accept the same room prefix. Run `npm install --package-lock-only` at the repository root after changing workspace packages. Keep call behavior in the core apps so every integration receives fixes.

The core apps run locally and build independently; deployments belong to integrations.

## Cloudflare

| Worker | Repository build root | Domain | Backend binding |
| --- | --- | --- | --- |
| `sncf-client` | `/integrations/client-integrations/sncf-client` | `sncf.helpbox.live` | `sncf-backend` |
| `sncf-staff` | `/integrations/staff-integrations/sncf-staff` | `staff.sncf.helpbox.live` | `sncf-backend` |
| `via-client` | `/integrations/client-integrations/via-client` | `via.helpbox.live` | `via-backend` |
| `via-staff` | `/integrations/staff-integrations/via-staff` | `staff-via.helpbox.live` | `via-backend` |

SNCF Workers Builds use `npm ci --prefix ../../.. && npm run build`, then `npx wrangler deploy --config wrangler.jsonc`. Their watch paths include the integration folder, its core app, `frontend/**`, and the root package manifests. Cloudflare's saved build roots/watch paths are dashboard/API settings, not Wrangler settings.

VIA currently deploys directly: `npm run deploy --workspace via-client` and `npm run deploy --workspace via-staff`. Its table entries are the roots to use if enabling Workers Builds. Deploy SNCF directly with the corresponding workspace commands. Existing Worker names, custom domains, API service bindings, and room prefixes are preserved.
