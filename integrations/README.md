# Integrations

Each integration contains brand configuration, any brand-specific assets/styles, a small Worker entrypoint, and one Wrangler config.

The single Worker for each integration serves the shared client and staff apps from `app/webclient/` and `app/staffclient/`, and routes API calls to the shared backend implementation in `app/backend/`. The client and staff hostnames both point to that same Worker.
