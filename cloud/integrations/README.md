# Integrations

Every site has the same features. An integration only contains its settings (`config.ts`), its brand files (`assets/`), a small Worker entrypoint and one Wrangler config. The design every site uses lives in `shared/`. Shared server code lives here: `site-worker.ts` (pages and calls), `management.ts` (staff and ads), `documents.ts` and `staff-not-found.ts`. Only Demo has a kiosk address, set with `boxHost`.

The single Worker for each integration serves the shared client and staff apps from `cloud/clients/webclient/` and `cloud/clients/staffclient/`, and routes API calls to the shared backend implementation in `cloud/backend/`. The client and staff hostnames both point to that same Worker.
