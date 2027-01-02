# Buna web

The web app for Buna, a household meal-planning agent: plan meals with the agent, shop, keep recipes
and cook. It is a static single-page app. The deployed app at [app.heybuna.com](https://app.heybuna.com)
talks to Buna's hosted backend, which is private (`docs/adr/0015-public-web-private-backend.md`); this
repo is the open-source front end.

![The Plan page: this week's meals on the left, tonight's lentil and squash soup on the right](docs/images/plan.webp)

## Run it

You need [Bun](https://bun.sh) 1.3.14 or newer and Node 22.12 or newer.

```sh
bun install
VITE_FAKE_BACKEND=1 bun run dev   # http://localhost:5173, no backend needed: a fictional household
bun run check        # lint, types, layering, budgets, copy, generated files, leak-scan, unit tests
bun run storybook    # every screen and its parts on http://localhost:6006
```

The fake backend runs the whole app in memory with a sample household, so you can build and test any
change without an account. Add `?demo=` to see another side of it: `new` (a first evening, with a made-up
agent that answers the message you copy), `door` (the sign-in page; any address, code 123456), `tonight`
(nothing planned after today), `imports` (an import in every state), `empty` (a new household), `errors` (each
room's main reads fail), `slow`, `offline`, `many` (150 recipes); `?demo=full` goes back. The tab remembers it.

## Run your own Buna

Buna's hosted backend is private, but you can run a smaller one of your own on Convex: plan, recipes,
Cook, shopping and your household, without the built-in assistant. Your own coding agent can install it
for you and add recipes to it. Start at [self-host/INSTALL.md](self-host/INSTALL.md).

## Working on it

Start with `CONTRIBUTING.md` (how to make and check a change). `AGENTS.md` has how the code is shaped
and the rules every change follows, `CONTEXT.md` the domain words, and `docs/adr/` the decisions
already taken. Maintainers: `docs/maintaining.md`. Looking for a first task? Take a
[good first issue](https://github.com/ionmesca/buna-web/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).

Bugs in the app are welcome as issues, whether you saw them on app.heybuna.com or in this code.
Report security problems privately, as `SECURITY.md` describes.

## Licence

The code is Apache-2.0, see `LICENSE`. Fonts, icons and component sources from other projects are
listed in `THIRD_PARTY_LICENSES.md`.

The pictures in `public/art` and the demo household's photos are CC BY 4.0 (`public/art/NOTICE.md`).
The Buna name, its logo and the app icons are reserved, and Apache-2.0 grants no right to them
(section 6), so a fork needs its own.
