# HelpBox frontends

The client and agent are separate Vite applications with their own entry points, HTML pages, build outputs, Wrangler configurations, and Cloudflare Workers. They share the call components, styles, and dependencies in this directory.

- `client/` builds the client app and deploys to the existing `frontend` Worker at https://frontend.nathan1demers.workers.dev.
- `agent/` builds the agent app and deploys to the `agent` Worker at https://agent.nathan1demers.workers.dev.
- Both connect to the shared `backend` Worker through a service binding.

Clients start a call and send its agent invitation link. Agents open the link or paste a client link or room code into their app. Each app uses `/call/<id>` on its own domain. Old client links continue to work. Old `/agent` links on the client domain redirect to the agent app.

## Local development

Use Node.js 24 or later and run `npm ci` in `frontend`. Start the backend locally, then run `npm run dev:client` and `npm run dev:agent` in separate terminals. The apps listen on ports 4182 and 4183. Set `HELPBOX_BACKEND_URL` if the backend uses another address.

## Build and deploy

Run `npm run check` to lint, type-check, build, and dry-run both deployments. `npm run deploy:client` deploys the client app, and `npm run deploy:agent` deploys the agent app. `npm run deploy` deploys both.

Both Cloudflare Builds projects use the `ItsNathand/HelpBox` repository and `/frontend` root directory. The client build command is `npm run build:client`, with `npx wrangler deploy --config client/wrangler.jsonc` as its deployment command. The agent uses `npm run build:agent` and `npx wrangler deploy --config agent/wrangler.jsonc`.

Build-time `VITE_CLIENT_URL` and `VITE_AGENT_URL` can override the default production URLs. If the agent domain changes, update the client's `AGENT_URL` redirect setting in `client/wrangler.jsonc` too. LiveKit credentials stay on the backend.
