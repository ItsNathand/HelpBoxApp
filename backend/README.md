```txt
npm install
npm run dev
```

```txt
npm run deploy
```

Bindings are declared in `cloudflare.config.ts`. To generate the `Env` type from it, run:

```txt
npm run typecheck
```

Then pass `Env` as the generic when instantiating `Hono`:

```ts
// src/index.ts
const app = new Hono<{ Bindings: Env }>()
```

## LiveKit test calls

Set `LIVEKIT_URL` to your LiveKit WebSocket URL. Configure it alongside `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and `TEST_PASSWORD` in `.dev.vars` for local runs or as Worker secrets in the target environment. Supply the test password at runtime and keep it out of the frontend bundle.

Send `POST /token` with `Content-Type: application/json` and `X-Test-Password` set to the shared test password. Send `{}` to start a new room. The `201` response contains `server_url`, `participant_token`, and `room_name`. On the second device, send the returned `room_name` in the JSON body to join the same room. Either device can include an optional `participant_name` for display. Each request creates a distinct participant identity and a join token valid for ten minutes.

This shared-password endpoint is for test calls. A production integration needs user authentication and per-session authorization.
