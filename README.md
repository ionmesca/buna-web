# Buna web

The web app for Buna, a household meal-planning agent: plan meals with the agent, shop, keep recipes
and cook. It is a static single-page app that talks to the Buna backend on Convex.

## Run it

```sh
bun install
bun run dev          # http://localhost:5173
bun run check        # lint, types, layering, budgets, copy, generated files, leak-scan, unit tests
bun run storybook    # shared UI on http://localhost:6006
```

Point the app at a backend with `VITE_CONVEX_URL` (see `.env.example`), or at runtime by editing
`public/config.js` in a built `dist/` (see `docs/self-host.md`).

## Working on it

Start with `AGENTS.md` (how the code is shaped and the rules every change follows), `CONTEXT.md`
(the domain words) and `docs/adr/` (decisions already taken).

## Licence

Apache-2.0, see `LICENSE`. Fonts, icons and component sources from other projects are listed in
`THIRD_PARTY_LICENSES.md`. The artwork in `public/art` is not open source yet (`public/art/NOTICE.md`).
