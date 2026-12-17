# HelpBox box client

The physical box needs to make only one request:

```bash
curl -X POST https://box.demo.helpbox.live/calls
```

On success it returns:

```json
{
  "id": "call-uuid",
  "url": "wss://calls.example",
  "token": "livekit-access-token"
}
```

Use `url` and `token` with the LiveKit SDK to connect. Use `id` for UI or logs only. The token is short-lived and must stay in memory.

The TypeScript helper sends the same request:

```ts
import { createBoxCall } from './src/index.ts'

const call = await createBoxCall()
```

It throws `BoxApiError` for network failures, HTTP errors, or malformed responses.

Opening the box host in a browser redirects to the demo website.
