# Buna's catalog

`recipes.json` holds Buna's recipe catalog in the format of [AGENTS-RECIPES.md](../AGENTS-RECIPES.md).
`bun run self-host:catalog` adds it to a self-hosted Buna (see [INSTALL.md](../INSTALL.md)). Each recipe
credits the page, video or app it came from. The photos are Buna's own, served from heybuna.com, and
free to reuse under CC BY 4.0 (`public/art/NOTICE.md`).

Maintainers rebuild it from the private catalog's records:
`bun scripts/build-self-host-catalog.ts --records <buna-catalog>/records`.
