# Shots

One file per domain, `<domain>.shots.ts`, owned by that domain's package. It exports
`shots: Shot[]` (type in `e2e/shots.spec.ts`). Run `bun run shots -- <domain>` (or `-- .` for every
domain); images land in `shots/<domain>/` (git-ignored). It takes the e2e lock and resets and seeds the
seeded lane like `bun run test:e2e` (`E2E_RESET=0` skips the reset while iterating).
