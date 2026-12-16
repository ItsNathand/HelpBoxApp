# VIA Rail HelpBox demo

| Worker | Project | Public URL |
| --- | --- | --- |
| `via-client` | `via/client` | https://via.helpbox.live |
| `via-staff` | `via/staff` | https://staff-via.helpbox.live |
| `via-backend` | `via/backend` | Private Worker service binding |

Each project installs its own dependencies with `npm ci`. Deploy the backend first using its Cloudflare CLI configuration and the `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` runtime secrets. Then run `npm run deploy` in the client and staff directories. VIA demo calls use a distinct room prefix.

The logo comes from [VIA Rail Canada](https://www.viarail.ca/en).
