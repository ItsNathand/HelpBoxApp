# AGENTS.md

A [Hono](https://hono.dev) app and the code around it, run by the Cloudflare Worker of every site. See [README.md](README.md) for what each file does.

- There is no backend Worker. Sites are built and deployed from `cloud/integrations/<site>/` with wrangler.
- Never write the bindings type by hand. `npm --prefix cloud run check --workspace backend` generates `Env` in `.cloudflare/types` from `cloud/integrations/demo/wrangler.jsonc`. A new binding or secret goes in the `wrangler.jsonc` of every site.
- A secret's local value goes in `.dev.vars` as `NAME=value`; the file is gitignored.
- Do not create Cloudflare resources (KV, D1, R2) or set IDs unless the user asks.

## Docs

Fetch https://hono.dev/llms.txt to find the page, then fetch it with the `Accept: text/markdown` header, for example `curl -H "Accept: text/markdown" https://hono.dev/docs/guides/best-practices`.

For Cloudflare (bindings, Workers APIs), start from https://developers.cloudflare.com/llms.txt; its pages also serve markdown with `Accept: text/markdown`.
