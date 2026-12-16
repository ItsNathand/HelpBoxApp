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

Set `LIVEKIT_URL` to your LiveKit WebSocket URL. Configure it alongside `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` in `.dev.vars` for local runs or as Worker secrets in the target environment.

Send `POST /token` with `Content-Type: application/json`. Send `{}` to start a new room. The `201` response contains `server_url`, `participant_token`, and `room_name`. On the second device, send the returned `room_name` in the JSON body to join the same room. Either device can include an optional `participant_name` for display. Each request creates a distinct participant identity and a join token valid for ten minutes.
