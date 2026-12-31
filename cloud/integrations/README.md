# Integrations

An integration is the regular passenger and staff apps with a brand. It only contains:

- `config.ts`: the site's settings. `Site` in `cloud/backend/src/sites/site.ts` lists them all.
- `assets/`: its logo, images and theme colours.
- `worker.ts`, `vite.config.ts`, `wrangler.jsonc` and `package.json`: the same few lines on every site, apart from names and addresses.

`shared/` holds the design and images every site uses. Only Demo has a kiosk address, set with `boxHost`. Beta is Demo with the features being tried out: turn one on for another site by adding its setting there. Demo's scheduled job also closes Beta's calls, because both use the same room prefix.
