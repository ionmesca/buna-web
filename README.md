# Buna web

The web app for Buna, a household meal-planning agent: plan meals with the agent, shop, keep recipes
and cook. It is a static single-page app. The deployed app at app.heybuna.com talks to Buna's hosted
backend, which is private (`docs/adr/0015-public-web-private-backend.md`); this repo is the open-source
front end.

## Run it

```sh
bun install
VITE_FAKE_BACKEND=1 bun run dev   # http://localhost:5173, no backend needed: a fictional household
bun run check        # lint, types, layering, budgets, copy, generated files, leak-scan, unit tests
bun run storybook    # every screen and its parts on http://localhost:6006
```

The fake backend runs the whole app in memory with a sample household, so you can build and test any
change without an account. Add `?demo=` to see another side of it: `imports` (an import in every state),
`empty` (a new household), `errors` (each room's main reads fail), `slow`, `offline`; `?demo=full` goes back. The
tab remembers it. The real backend is not public; maintainers point the app at it with
`VITE_CONVEX_URL` (see `.env.example`).

## Working on it

Start with `AGENTS.md` (how the code is shaped and the rules every change follows), `CONTEXT.md`
(the domain words) and `docs/adr/` (decisions already taken).

## Licence

Apache-2.0, see `LICENSE`. Fonts, icons and component sources from other projects are listed in
`THIRD_PARTY_LICENSES.md`. The artwork in `public/art` and the demo household's
photos are not open source yet (`public/art/NOTICE.md`, `fixtures/household/demo/photos/NOTICE.md`).
