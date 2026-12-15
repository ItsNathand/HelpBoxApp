# HelpBox

HelpBox is a video support app with three independent Cloudflare Workers:

- `backend/` serves the call-token API.
- `client/` is the customer app.
- `staff/` is the support staff app.

Each app has its own source, dependencies, build, and Cloudflare configuration. The client and staff frontends have no shared code.

## Frontend apps

Run `npm ci` and then `npm run dev` in either `client/` or `staff/`. Set `HELPBOX_BACKEND_URL` if the backend uses another local address. Build with `npm run build`; deploy with `npm run deploy`.

The client is served at `https://sncf.helpbox.live`; staff is served at `https://staff.sncf.helpbox.live`. Cloudflare creates the DNS records and certificates for these custom Worker domains. Cloudflare Builds use root directory `/client` or `/staff`, build command `npm run build`, and deploy command `npx wrangler deploy --config wrangler.jsonc`.
