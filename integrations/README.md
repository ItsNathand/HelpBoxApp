# Integrations

Every integration has the same layout: `config.ts`, optional shared `public/` assets, and `client/`, `staff/`, and `backend/` apps.

Branding, paired URLs, and room prefix belong in the integration's `config.ts`. Customer and staff apps import their respective unbranded core entry points. Backend apps instantiate the shared token API. Per-app configuration, themes, and assets contain only that app's differences.

Keep shared behavior in `shared/` and customer/staff screen behavior in the core apps. See the [project README](../README.md) for development, validation, deployment roots, and adding an integration.
