# AGENTS.md

Buna web: the open-source web app for Buna, a household meal-planning agent. A static Vite SPA
(React 19, TanStack Router) that talks to Buna's hosted Convex backend.

**This repo is public; the backend (`buna`) and the native app (`buna-native`) are private** (ADR 0015).
The app and its checks run without them, on the in-memory fake backend. Never copy backend code, household
data, deployment names or secrets here. What crosses is the generated contract in `inputs/`.

## Read first

- `CONTEXT.md`: the domain words. Use them in code, tests and copy.
- `docs/adr/`: decisions not to re-litigate. `docs/decisions/`: web behaviour that departs from native
  (its README explains the package codes and "Lead" in older files and comments).
- `docs/design-system/brand.md`: the logo, its greens, and where each may stand. Read it before drawing
  anything that carries Buna's look.
- `docs/owners.md`: where each thing lives, and which domain fakes which backend function.
- `docs/native-sources.md`: the native files each surface mirrors. Native is the source of truth for
  behaviour; without access to it, go by what the web app does today and `docs/decisions/`.
- `docs/maintaining.md`: read it before running the e2e, contract, visual or shots suites, refreshing
  `inputs/` or tokens, touching a backend, or deploying. All of those need private access.

## Commands

- `VITE_FAKE_BACKEND=1 bun run dev`: the app on http://localhost:5173 with a fictional household
- `bun run check`: lint, types, layering, budgets, boundaries (network, key listeners), stories, copy,
  generated drift, leak-scan, unit tests
- `bun run test <path>`: one unit test file while you work (watch mode)
- `bun run test:browser`: `*.browser.test.tsx` in real Chromium (once: `bunx playwright install chromium`)
- `bun run check:ds`: every story as a test, with axe, then the browser tests (after any UI change)
- `bun run check-dist`: production build, then what may ship (no fakes, no test hooks, lazy rooms)
- `bun run gen`: regenerate every generated file from committed inputs
- `bun run storybook`: shared UI, whole screens and each domain's parts on :6006
- `VITE_FAKE_BACKEND=1 bun run dev`: the app on the demo household; `?demo=new|door|tonight|imports|empty|errors|slow|offline|many|free|plus`
  switches its scene for the tab

CI runs `check`, `check-dist` (with the live site's settings, from `vercel.json`) and `check:ds` on every pull request.

Installing someone's own Buna (their own Convex backend, `self-host/`): follow `self-host/INSTALL.md`.

## Shape (layers point down; `.dependency-cruiser.cjs` enforces it)

- `src/routes`: thin, at most 60 lines. Parse params and search with Zod, guard, prewarm, render one screen.
- `src/shell`: the app frame and its hosts (sidebar, tab capsule, + sheet, palette, Ask panel, acknowledgements).
- `src/domains/<d>/index.ts` is the module's interface, at most 12 exports. Import other domains only
  through it. Inside: `data.ts` (reads), `actions.ts` (writes), `rules.ts` / `rows.ts` / `machine.ts` /
  `timeline.ts` (pure: no React, no backend), `ui/`. Cook, Chat, Voice, Settings and Onboarding are lazy
  rooms: their `index.ts` and `actions.ts` hold metadata only (handlers via `load()`, screens via lazy
  routes), because the catalogue loads them up front (`check-dist` enforces it).
- Every domain's `index.ts` is in the first load (the catalogue imports it), so it only re-exports:
  `export { X } from "./ui/X"`, or `export * as xScreens from "./screens"` for a group. Never build an
  object, wrapper or HOC around screens in the index; that makes them part of the first load. A slot
  that is not drawn at first paint is a `lazy()` component. The first load has a budget, 220 KB gzip
  (`check-dist` names the largest contributors when it fails; docs/decisions/2026-10-04-int-bundle.md).
- App code builds schemas with `zod/mini` (`z.optional(s)`, `.check(z.minLength(1))`), never full zod, which
  costs about 15 KB of the first load (`check-dist` refuses it). Tests and fixtures may use full zod.
- Shell parts closed at first paint (sheets, dialogs, popovers) load after it through
  `src/shell/deferred.tsx`; register new ones in `src/shell/after-paint.ts`, and open them with
  `onLoadError={couldNotOpen(close)}` (`src/shell/LoadTrouble.tsx`) so a failed load says so.
- `src/actions`: the one way to change data. Generic; imports no domain.
- `src/context`: read-only screen context that domains publish (for future agent read tools).
- `src/backend`: the ONLY code that imports `convex/*`, `better-auth/*`, `@convex-dev/*`, calls `fetch`
  (or any other network global), or names a Convex function. Its factory picks the real or fake adapter;
  fakes in `src/backend/fake` load only behind a dev or e2e flag (ADR 0004).
- `src/design-system`: tokens, UI SDK primitives (in Buna's look), Buna components, `<Icon>`. A leaf.
- `src/app`: the composition root (action catalogue, providers). Only `src/main.tsx` imports it.
- `src/lib`: generic helpers with no domain words.

## Rules

1. Read data with `useBackendQuery` in a domain `data.ts`. Change data only through actions
   (`defineAction`, run by the runner). Components never call `useMutation`.
2. Screens use semantic token classes (`bg-surface`, `text-label-secondary`). No hex, rgb, oklch or
   `dark:` colour classes.
3. One green: `action-affirmative` marks the one committing act per component. Ordinary actions are ink.
4. Icons: `<Icon name="plan" active />`. Phosphor Regular, Fill when active. Never lucide.
5. Shared UI: wrap the UI SDK part in `primitives/` (read `node_modules/@ui-sdk/react/docs/components/<part>.md`
   first, ADR 0017), style it with Buna tokens, then a story. Never a stock look, colours or icons.
6. Every shared component has a story (light, dark, phone, desktop). A shell or domain part you change gets
   its state in `src/shell/*.stories.tsx` or `src/domains/<d>/ui/<d>.stories.tsx`, on the demo household
   (`fixtures/household/demo-world.tsx`). Every animation respects reduced motion.
7. State someone might link to lives in the URL (ADR 0006).
8. Copy: sentence case, no em dashes, no exclamation marks, "…" not "...", no terminal period on display
   titles, no "Buna" label above agent replies.
9. Receipts never navigate. Agent and voice results never move the user.
10. Plan is a rolling horizon. Never weeks as a unit; never dinner time, start-by or deadline UI.
11. Budgets: `.tsx` 250 lines, `.ts` 300, routes 60, functions 80, domain index 12 exports, primitives 700.
12. Tests go through a module's interface. Fake only at the five seams (ADR 0004). Never mock our own
    modules, assert call counts, or recompute the expected value.
13. Window key listeners live only in `src/actions/shortcuts.ts`. Single letters never fire in text fields.

## Safety (hard)

- No production, ever. Never deploy to Buna's own backend from this repo, and never `vercel deploy --prod`: a merge
  to `main` deploys the app. `scripts/lib/convex-guard.sh` refuses the protected deployments.
- No accounts or passwords on any cloud backend. Test accounts exist only on the local backend.
- No model spend in tests: scripted chat transport, `scripts/fake-openai.ts`, fake voice.
- Never print or commit secrets, real household data, private names, deployment names or real emails
  (`bun run leak-scan` is part of `check`). Use the fictional household in `fixtures/`. If leak-scan
  says private names were not checked and you work for a maintainer, set the key before pushing
  (`docs/maintaining.md`); outside contributors can ignore that line.
- Generated files: regenerate with `bun run gen`, never hand-edit.

## Making a change

- Branch from `main` and open a pull request to `main` (`CONTRIBUTING.md`).
- A new domain word: add it to `CONTEXT.md` in the same change. A hard-to-reverse choice with real
  alternatives: an ADR (`docs/adr/NNNN-slug.md`). Web behaviour that differs from native:
  `docs/decisions/<date>-<slug>.md` (date, context, decision, consequence).
- A new dependency: `bun add --exact`, in its own `deps:` commit that lists the commands.
- A new action: name (the backend MCP tool name when the job matches), title, description ("Use when …"),
  Zod input, effect, risk, confirm. `src/app/catalog.test.ts` checks it.
- A new generated file: a `scripts/**/*.generator.ts` (see `scripts/lib/generator.ts`) that reads only
  committed inputs, so a clean clone passes `check`.

## Done means

`bun run check` passes, `bun run check:ds` passes if you touched shared UI, and you looked at the
rendered UI on the fake backend at 390 px and 1440 px wide, in light and dark. If the change affects a
journey in `e2e/`, that suite passes too; without backend access, say so in the pull request and a
maintainer runs it.
