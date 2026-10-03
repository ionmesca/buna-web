# Shots

One file per domain, `<domain>.shots.ts`, owned by that domain's package. It exports
`shots: Shot[]` (type in `e2e/shots.spec.ts`). Run `bun run shots -- <domain>`; images land in
`shots/<domain>/` (git-ignored).
