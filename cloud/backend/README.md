# Backend

The server code Demo, SNCF, Via and Beta all run. It is not deployed by itself: each site's Worker in `cloud/integrations/` calls `createSiteWorker` with its settings.

- `src/sites/`: `site-worker.ts` (pages and routing), `management.ts` (staff and ads), `documents.ts` ([details](src/sites/DOCUMENTS.md)), `box.ts` (kiosk) and `staff-not-found.ts`. `site.ts` lists every setting a site can have.
- `src/app.ts`: call tokens, the call queue and staff sessions.
- `src/supabase.ts`: every request to Supabase goes through `supabase()`.
- `supabase/`: [migrations, staff accounts and account emails](supabase/README.md).

`POST /token` accepts a JSON object with optional `room_name` and `participant_name`. Omit `room_name` to create a call; pass the returned room name to join it. The response includes `server_url`, `participant_token`, and `room_name`. Each request creates a distinct participant identity and a token valid for ten minutes. Room prefixes keep sites apart.

Check the types with `npm --prefix cloud run check --workspace backend`. See the [project README](../../README.md) for the full layout and deployment.
