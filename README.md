# HelpBox

Simple layout:

- `client/`: core customer app, reusable frontend logic, common assets, Vite helper, and Worker proxy.
- `staff/`: staff screens using the reusable client modules.
- `backend/`: token API implementation and deployment configuration.
- `integrations/sncf/` and `integrations/via/`: branding/configuration plus customer and staff apps.
- `tests/`: API, room, translation, proxy, and browser checks.

There is no separate shared folder. Common frontend modules live in `client/src/`; room and session utilities there are also reused by the backend. Common assets live in `client/public/`. Integration assets and styles override the core defaults.

From the repository root:

```sh
npm ci
npm run dev --workspace backend
npm run dev --workspace client
npm run dev --workspace staff
```

Run those dev commands in separate terminals. Customer/staff ports are 4182/4183; `/token` proxies to port 8787 or `HELPBOX_BACKEND_URL`. Put local LiveKit credentials in `backend/.dev.vars`.

Use workspace names `sncf-client`, `sncf-staff`, `via-client`, and `via-staff` for integrations. Their existing backend service bindings and production domains are preserved. Integration backend folders are not required by the frontend builds.

`npm run check` runs lint, 15 automated tests, all seven builds/typechecks, and frontend deployment dry runs. `npm run test:browser` checks layout, assets, translations, and error recovery. Use `HELPBOX_LIVE_TESTS=1 npm run test:browser` for real LiveKit calls.

Deploy frontends with `npm run deploy --workspace <integration>-<role>`. Cloudflare frontend build roots remain `/integrations/<integration>/<role>`.
