# Integrations

Customer integrations live in `client-integrations/`; staff integrations live in `staff-integrations/`. Each app imports the corresponding unbranded core app from the repository root and supplies configuration, translations, assets, and optional styles.

Deployable apps own their Cloudflare configuration. Shared logic stays in `client/` and `staff/`. See the [project README](../README.md) for development, deployment roots, and adding an integration.

VIA’s existing independent token service lives in `backend-integrations/via-backend/`.
