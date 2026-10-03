# Owners

Who owns which files during web v1. A package edits only what it owns; everything else goes through the owner
(or a decision file in `docs/decisions/` that the owner lifts later). Other modules import a domain only through
its `index.ts` (enforced by `.dependency-cruiser.cjs`).

| Area | Owner | Consumers |
|---|---|---|
| `package.json`, `bun.lock`, `CONTEXT.md`, `AGENTS.md`, `src/app/**` (catalog, providers), `playwright.config.ts`, `docs/owners.md`, `docs/releases/**` | Lead | all |
| `src/design-system/**`, `.storybook/**`, `scripts/tokens/**`, `scripts/icons-sync.ts`, `public/fonts/**`, `e2e/visual/**`, `inputs/native-*.json`, `inputs/icon-manifest.json` | P0.2 | all |
| `src/backend/**` (except `voice-live.ts`), `src/backend/links.ts`, `src/actions/**`, `src/context/**`, `fixtures/household/index.ts`, `tests/contract/_harness.ts`, `inputs/function-spec.json`, `inputs/mcp-catalog.json` | P0.3 | all |
| `src/shell/**` (presentational hosts with typed render slots, `src/shell/slots.ts`), `src/router.tsx`, `src/main.tsx`, `e2e/shell.spec.ts` | P1 | S1, S8, S9, S10 fill slots |
| `src/routes/**` | P1 writes the stubs; each screen package owns the route files for its URLs after P1 lands | |
| `src/domains/session/**` | S1 | P1 renders the gate |
| `src/domains/onboarding/**` incl. `allergens.ts` | S2 | |
| `src/domains/plan/**` incl. `FeedbackControl`, `set_slot_status`, `save_cook_feedback` | S3 | S7, S2 |
| `src/domains/shopping/**` | S4 | |
| `src/domains/library/**` incl. import intake, `ImportCard`, `useImportJob`, review editor, `save_import` | S5 | S2 |
| `src/domains/recipe/**` incl. `RecipeMenu`; `src/domains/measure/**` | S6 | S3, S4, S5, S10 |
| `src/domains/cook/**` incl. `finish_cooking`, Done | S7 | S6 (Cook entry) |
| `src/domains/chat/**` incl. `useChatDraft`, `AskContent` | S8 | P1 slots |
| `src/domains/voice/**`, `src/backend/voice-live.ts` | S9 | P1 slots |
| `src/domains/settings/**`, `src/domains/household/**` | S10 | S1, S2, S3, S4, S6, P1 |
| `scripts/{fake-openai.ts, e2e-backend.sh, backend-preview.sh, preview-keys.sh}`, `e2e/{global-setup.ts, seed/index.ts, shots.spec.ts}` | B1 | all |
| Per domain: `src/backend/schemas/<d>.ts`, `src/backend/fake/handlers/<d>.ts`, `tests/contract/<d>.contract.ts`, `e2e/<d>.spec.ts`, `e2e/seed/<d>.ts`, `fixtures/household/<d>.ts`, `fixtures/wire/<d>/` | that domain's package | |

## Shared files and how to touch them

- `src/app/catalog.ts`: one line per domain (`...<d>Actions`), in its own `chore(catalog):` commit.
- A missing shadcn primitive: check `release/web-v1` first, add it with the shadcn CLI restyled the way P0.2 restyled
  the others, one primitive per `feat(design-system):` commit, with a story.
- Dependencies: one separate `deps:` commit listing the exact commands; the Lead re-runs them on merge.
