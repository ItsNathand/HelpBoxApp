# HelpBox demo kiosk

Send an empty POST to `https://box.demo.helpbox.live/calls` once when a passenger starts a call. This public endpoint always creates a new passenger session. It ignores supplied fields and credentials.

Opening the API host in a browser redirects to `https://demo.helpbox.live/`.

A 201 response contains three strings. Use `url` and `token` to connect with the LiveKit SDK. The `id` is the UUID for the call. The call appears in the staff queue as soon as it is created, before the kiosk connects and before the passenger allows the microphone and camera. Enable those devices with the passenger’s consent. Disconnect from LiveKit when the passenger ends the call.

Keep the token in memory and out of logs. The backend issues it for ten minutes. A 503 response means the service is unavailable. Offer a retry. Each successful request creates a fresh session.

The adapter runs inside the demo Worker. The shared backend owns room creation, token signing, queue handling and Supabase access.
