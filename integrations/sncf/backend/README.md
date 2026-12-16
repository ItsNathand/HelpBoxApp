# SNCF token API

This app deploys `sncf-backend` and imports the shared token API. Its room prefix comes from the integration’s `config.ts`.

Run `npm run check --workspace sncf-backend` or `npm run deploy --workspace sncf-backend` from the repository root. Configure the existing Worker’s LiveKit secrets before its first deployment; local values belong in this app’s ignored `.dev.vars` file.

See the [token API documentation](../../../backend/README.md) and [project guide](../../../README.md).
