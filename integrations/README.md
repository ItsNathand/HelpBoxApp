# Integrations

Each integration owns `config.ts`, optional shared assets in `public/`, and its `client/` and `staff/` apps.

Apps reuse the core customer/staff entry points. Common frontend logic and assets live in `client/`; token API logic lives in `backend/`. Keep only integration-specific configuration, assets, and styles here.
