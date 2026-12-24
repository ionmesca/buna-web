# AGENTS.md

Buna web: the open-source web app for Buna, a household meal-planning agent. A static Vite SPA
(React 19, TanStack Router) that talks to the Buna Convex backend, which lives in its own repo.

**This repo is public; the backend repo (`buna`) is private** (ADR 0015). Never copy backend code,
household data, deployment names or secrets here. What crosses is the generated contract in `inputs/`.

## Read first

- `CONTEXT.md`: the domain words. Use them in code, tests and copy.
- `docs/adr/`: decisions not to re-litigate. `docs/decisions/`: web behaviour that departs from native.
- `docs/owners.md` (from the G0 gate): which package owns which files. Touch only files you own.
- `docs/native-sources.md`: the native files each surface mirrors. Native is the behaviour source of truth.

## Commands

- `bun run dev`: the app on http://localhost:5173
- `bun run check`: lint, types, layering, budgets, boundaries (network, key listeners), stories, copy,
  generated drift, leak-scan, unit tests
- `bun run test <path>`: one unit test file while you work (watch mode)
- `bun run test:browser`: `*.browser.test.tsx` in real Chromium
- `bun run check:ds`: every story as a test, with axe, then the browser tests (after any UI change)
- `bun run test:e2e`: Playwright journeys (desktop Chromium, iPhone WebKit) on the seeded LOCAL backend
  lane, fake model, under the shared e2e lock (one run at a time across worktrees). Needs a signed-in
  setup; `E2E_SIGNED_OUT=1` for runs that test signed-out pages only
- `bun run test:e2e:pristine`: the same on a fresh, unclaimed local backend (claim, onboarding, first plan)
- `bun run shots -- <domain>`: screenshots of `e2e/shots/<domain>.shots.ts` into the ignored `shots/<domain>/`
- `bun run test:contract`: domain contract tests against the local backend (under the lock)
- `bun run test:visual`: design-system visual baselines (under the lock)
- `bun run check-dist`: production build, then what may ship (no fakes, no test hooks, lazy rooms)
- `bun run gen`: regenerate every generated file from committed inputs
- `bun run storybook`: shared UI, whole screens and each domain's parts on :6006
- `VITE_FAKE_BACKEND=1 bun run dev`: the app on the demo household; `?demo=imports|empty|errors|slow|offline`
  switches its scene for the tab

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
- `src/design-system`: tokens, shadcn Base UI primitives (restyled), Buna components, `<Icon>`. A leaf.
- `src/app`: the composition root (action catalogue, providers). Only `src/main.tsx` imports it.
- `src/lib`: generic helpers with no domain words.

## Rules

1. Read data with `useBackendQuery` in a domain `data.ts`. Change data only through actions
   (`defineAction`, run by the runner). Components never call `useMutation`.
2. Screens use semantic token classes (`bg-surface`, `text-label-secondary`). No hex, rgb, oklch or
   `dark:` colour classes.
3. One green: `action-affirmative` marks the one committing act per component. Ordinary actions are ink.
4. Icons: `<Icon name="plan" active />`. Phosphor Regular, Fill when active. Never lucide.
5. Shared UI: shadcn CLI first (`bunx --bun shadcn@latest add <name>`, Base UI flavour), then restyle
   with Buna tokens, then a story. Never the stock shadcn look, colours or icons.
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
14. Copy nothing from the private Next.js app. Read it for patterns, then re-implement.

## Safety (hard)

- No production, ever. Never deploy the backend to production or to the shared dev deployment, and never
  `vercel deploy --prod`. `scripts/lib/convex-guard.sh` refuses both deployments. Preview deploys belong
  to the Lead (`scripts/backend-preview.sh` for the preview backend).
- No accounts or passwords on any cloud backend. Test accounts exist only on the local backend
  (127.0.0.1:3210/3211, started by `scripts/e2e-backend.sh`). Package agents never start their own.
- No model spend in tests: scripted chat transport, `scripts/fake-openai.ts`, fake voice. Never run the
  backend's evals.
- Never print secrets. Never `convex env list`; read one non-secret value at a time.
- Never commit secrets, real household data, family names, deployment names or real emails
  (`bun run leak-scan` is part of `check`). Use the fictional household in `fixtures/`.
- Generated files: regenerate with `bun run gen`, never hand-edit.

## Working in a package

- Branch `pkg/<x>` from `release/web-v1`, in a worktree (`~/Developer/buna-web-wt/<x>`). `main` only
  fast-forwards to reviewed release commits, each recorded in `docs/releases/web-v1.md`.
- Dependencies: `bun add --exact`, committed alone as a `deps:` commit that lists the commands.
- A new domain word: add it to `CONTEXT.md` in the same change. A hard-to-reverse choice with real
  alternatives: an ADR (`docs/adr/NNNN-slug.md`). Web behaviour that differs from native:
  `docs/decisions/<date>-<pkg>-<slug>.md` (date, context, decision, consequence).
- A new action: name (the backend MCP tool name when the job matches), title, description ("Use when …"),
  Zod input, effect, risk, confirm. `src/app/catalog.test.ts` checks it.
- A new generated file: a `scripts/**/*.generator.ts` (see `scripts/lib/generator.ts`) that reads only
  committed inputs, so a clean clone passes `check`.

## Done means

`bun run check` passes, the affected stories pass, your e2e spec passes on the local backend, and you
looked at the rendered UI at 390 px and 1440 px wide, in light and dark.
