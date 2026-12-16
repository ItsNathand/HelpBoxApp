# Integrations

Each integration contains one config, its logo, and thin client/staff launchers with Cloudflare settings.

The launchers import the regular apps from the root `client/` and `staff/` folders. Integration behavior stays in those core apps. A small backend wrapper sets the integration room prefix when it needs its own Worker.
