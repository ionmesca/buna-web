# Maintaining Buna web

For people with access to the private repositories (`buna`, the backend; `buna-native`, the iPhone and
Mac app) and to the deployed app. Contributors need none of this: see `CONTRIBUTING.md`.

## The denylist key

`scripts/lib/denylist.ts` lists the private names, deployment names and host that must never appear
here, as digests keyed with `BUNA_DENYLIST_KEY`. The key is random and is never committed: with it, the
entries could be guessed.

- **On your machine:** put `BUNA_DENYLIST_KEY=<key>` in `.env.local` at the root of each checkout or
  worktree, or export it from your shell profile.
- **In CI:** the repository secret `BUNA_DENYLIST_KEY`. Runs on `main` and on our own branches
  fail without it. Pull requests from forks and Dependabot never see the secret and skip these rules, so a
  maintainer runs `bun run leak-scan` on the branch before merging one.
- **Before you push:** a pushed branch is public at once. If `bun run leak-scan` says private names
  were not checked, set the key first.
- **To add a value:** `bun scripts/lib/denylist.ts entry <value>`, then paste the line into its list.
- **To change the key:** make a new one (`openssl rand -hex 32`) and set it on your machine. Replace
  `KEY_CHECK` with what `bun scripts/lib/denylist.ts key-check` prints, then every entry with `entry`
  and its value. Update the CI secret and push together: a key and a list that do not match fail.

Without the key, `scripts/lib/convex-guard.sh` refuses every deployment except a local anonymous one.

## Suites that need the backend or a Mac

Point `BACKEND_DIR` at a feature worktree of the backend. The e2e and contract suites run on LOCAL
backends only, with a fake model, under one machine-wide lock (`scripts/e2e-backend.sh` explains the lanes).

- `bun run test:e2e`: Playwright journeys (desktop Chromium, iPhone WebKit) on the seeded lane. Needs a
  signed-in setup; `E2E_SIGNED_OUT=1` for runs that test signed-out pages only
- `bun run test:e2e:pristine`: the same on a fresh, unclaimed backend (claim, onboarding, first plan)
- `bun run test:contract`: domain contract tests against the seeded lane
- `bun run shots -- <domain>`: screenshots of `e2e/shots/<domain>.shots.ts` into the ignored `shots/<domain>/`
- `bun run test:visual`: design-system baselines, recorded on macOS

Test accounts exist only on those local backends (127.0.0.1), started by `scripts/e2e-backend.sh`.

## Refreshing what comes from the private repositories

- `bun run inputs:refresh`: the function spec, the MCP catalogue and the chat-stream fixtures, from
  the backend. Then `bun run gen`, and commit both.
- `bun run tokens:refresh`: the design tokens, from the native app (`BUNA_NATIVE_DIR`).
- `docs/native-sources.md` names the native files each surface mirrors. Update the commit there when
  you re-read one.

Nothing else crosses over: read the private code for patterns, then write it again here (ADR 0015).

## Deploying

- A merge to `main` deploys app.heybuna.com through Vercel. Never run `vercel deploy --prod`.
- Backend deploys happen in the backend's repo, never from here. The preview backend is touched only
  through `scripts/backend-preview.sh` and `scripts/preview-keys.sh`; the guard refuses the shared
  development and production deployments.
- Never `convex env list`, which prints secrets; read one non-secret value at a time. Never run the
  backend's evals from here.
- Dependencies: `bun add --exact`, committed alone as a `deps:` commit that lists the commands.
- Dependabot proposes minor and patch updates on Mondays, for packages named in `package.json` only, and no
  security fixes for Bun. Run `bun audit` when you take its pull request, and `bun audit fix` for what it names.
