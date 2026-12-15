# HelpBox frontend

The client interface is at `/`. Clients start a call and send the generated agent invitation to the person helping them. The agent interface is at `/agent`, where an agent can paste either a call link or a room code. An agent invitation opens `/agent/call/<id>` directly. Client links use `/call/<id>`. Both views have video, audio, camera controls, and local video preview. Agents return to their workspace when they leave a call.

Calls are joined through invitation links. Existing `/call/<id>` and `?room=` links continue to work.

## Run locally

Use Node.js 24 or later and run `npm ci`. Start the HelpBox backend locally, then run `npm run dev` here. Vite forwards token requests to `http://127.0.0.1:8787`. Set `HELPBOX_BACKEND_URL` when your local backend uses another address.

## Deploy to Cloudflare Workers

Deploy the HelpBox token Worker named `backend` in the same Cloudflare account with its LiveKit settings. If its name differs, update the service binding in `wrangler.jsonc`. From the `frontend` directory run `npm ci`, authenticate with `npx wrangler login`, and run `npm run deploy`. For Workers Builds connect `ItsNathand/HelpBox`, set the root directory to `frontend`, and use `npm run build` as the build command and `npx wrangler deploy` as the deploy command.

Run `npm run check` to lint, type-check, build, and dry-run the deployment. The browser requests tokens from the same origin. Call tokens stay in memory. English, French, and Polish labels follow the browser language.
