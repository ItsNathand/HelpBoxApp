# HelpBox frontend

A plain-text interface for HelpBox test calls. Enter the test password and start a call. Give the room code to the other person so they can enter it with their test password and join. Each person can enable their microphone or camera and leave at any time.

## Run locally

Use Node.js 24 or later and run `npm ci`. Start the HelpBox backend locally, then run `npm run dev` here. Vite forwards token requests to `http://127.0.0.1:8787`. Set `HELPBOX_BACKEND_URL` when your local backend uses another address.

## Deploy to Cloudflare Workers

Deploy the HelpBox token Worker named `backend` in the same Cloudflare account with its LiveKit settings and test password. If its name differs, update the service binding in `wrangler.jsonc`. From the `frontend` directory run `npm ci`, authenticate with `npx wrangler login`, and run `npm run deploy`. For Workers Builds connect `ItsNathand/HelpBox`, set the root directory to `frontend`, and use `npm run build` as the build command and `npx wrangler deploy` as the deploy command.

Run `npm run check` to lint, type-check, build, and dry-run the deployment. The browser requests tokens from the same origin. Credentials stay in memory for the call. English, French, and Polish labels follow the browser language.
