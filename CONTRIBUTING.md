# Contributing to Buna web

Thanks for helping. This repository is the web front end of Buna. The backend is private
([ADR 0015](docs/adr/0015-public-web-private-backend.md)), and you never need it: the app runs whole
on an in-memory fake backend with a fictional household.

## Set up

You need [Bun](https://bun.sh) 1.3.14 or newer and Node 22.12 or newer.

```sh
bun install
VITE_FAKE_BACKEND=1 bun run dev      # the app on http://localhost:5173
bun run storybook                    # shared components on http://localhost:6006
bunx playwright install chromium     # once, for the browser tests
```

## Make a change

1. For anything larger than a fix, open an issue first, so we agree on the direction before you
   spend time on it.
2. Fork, and branch from `main`.
3. Read [`AGENTS.md`](AGENTS.md): how the code is shaped and the rules every change follows. It is
   written for people and coding agents alike. [`CONTEXT.md`](CONTEXT.md) has the domain words, and
   [`docs/adr/`](docs/adr) the decisions already taken.
4. Keep the pull request to one thing. For a visible change, add screenshots at 390 px and 1440 px
   wide, in light and dark.

## Check it

These three run without a backend, an account or a secret, and CI runs the same ones on your pull
request:

| Command | What it checks |
|---|---|
| `bun run check` | lint, types, layering, budgets, copy, generated files, private data, unit tests |
| `bun run check:ds` | every shared component's stories, with accessibility checks, and the browser tests |
| `bun run check-dist` | the production build: what may ship, and the first-load size budget |

`check` prints that private names were not checked. That is expected: only maintainers hold the key.

The other suites are for maintainers, and you can leave them alone: `test:e2e`, `test:e2e:pristine`,
`shots` and `test:contract` need the private backend, `test:visual` compares against macOS baselines,
and `inputs:refresh` and `tokens:refresh` read private repositories. If your change needs one of them,
say so in the pull request and a maintainer will run it.

## What fits here

- Fixes and improvements to the web app: interface, accessibility, speed, copy, tests, docs.
- A change that needs the backend to behave differently cannot be made here. Open an issue that
  describes what you need.
- `src/backend/api.gen.ts` and the files in `inputs/` are generated from the backend. Do not edit them.
- Never include real household data, real email addresses or credentials. Use the fictional household
  in `fixtures/`.

Found a security problem? Follow [`SECURITY.md`](SECURITY.md) instead of opening an issue.

## Licence

Contributions come in under the project's licence, Apache-2.0 (section 5). There is no separate
agreement to sign.
