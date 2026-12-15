# HelpBox frontend

A mobile interface for HelpBox video calls. Each new call gets a unique `/call/<id>` URL in the address bar. Share or copy that link to invite someone. Opening or refreshing that link shows the join screen for the same room. Existing `?room=` invite links also work. You can also enter a room code through “Join an existing call”. Each person chooses when to enable their microphone or camera and can leave at any time.

## Run locally

Use Node.js 24 or later and run `npm ci`. Start the HelpBox backend locally, then run `npm run dev` here. Vite forwards token requests to `http://127.0.0.1:8787`. Set `HELPBOX_BACKEND_URL` when your local backend uses another address.

## Deploy to Cloudflare Workers

Deploy the HelpBox token Worker named `backend` in the same Cloudflare account with its LiveKit settings. If its name differs, update the service binding in `wrangler.jsonc`. From the `frontend` directory run `npm ci`, authenticate with `npx wrangler login`, and run `npm run deploy`. For Workers Builds connect `ItsNathand/HelpBox`, set the root directory to `frontend`, and use `npm run build` as the build command and `npx wrangler deploy` as the deploy command.

Run `npm run check` to lint, type-check, build, and dry-run the deployment. The browser requests tokens from the same origin. Call tokens stay in memory. English, French, and Polish labels follow the browser language.
