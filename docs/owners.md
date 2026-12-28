# Owners

Where each thing lives, and which domain owns it. "Owns" means the one place a thing is defined, not a person:
anyone may change any file in a pull request. Other modules import a domain only through its `index.ts`
(enforced by `.dependency-cruiser.cjs`). Codes such as S4 are the packages the first version was built in
(`docs/decisions/README.md`).

| Area | Built as | Used by |
|---|---|---|
| `package.json`, `bun.lock`, `CONTEXT.md`, `AGENTS.md`, `src/app/**` (catalog, providers), `playwright.config.ts`, `docs/owners.md`, `docs/releases/**` | shared | all |
| `src/design-system/**`, `.storybook/**`, `scripts/tokens/**`, `public/fonts/**`, `e2e/visual/**`, `inputs/native-*.json`, `inputs/icon-manifest.json` | P0.2 | all |
| `src/backend/**` (except `voice-live.ts`), `src/backend/links.ts`, `src/actions/**`, `src/context/**`, `fixtures/household/index.ts`, `tests/contract/_harness.ts`, `inputs/function-spec.json`, `inputs/mcp-catalog.json` | P0.3 | all |
| `src/shell/**` (presentational hosts with typed render slots, `src/shell/slots.ts`), `src/router.tsx`, `src/main.tsx`, `e2e/shell.spec.ts` | P1 | S1, S8, S9, S10 fill slots |
| `src/routes/**` | P1, then the domain each URL belongs to | |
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
| Per domain: `src/backend/schemas/<d>.ts`, `src/backend/fake/handlers/<d>.ts`, `tests/contract/<d>.contract.ts`, `e2e/<d>.spec.ts`, `e2e/seed/<d>.ts`, `fixtures/household/<d>.ts`, `fixtures/wire/<d>/` | that domain | |

## Shared files and how to touch them

- `src/app/catalog.ts`: one line per domain (`...<d>Actions`), in its own `chore(catalog):` commit.
- A missing shadcn primitive: add it with the shadcn CLI and restyle it the way the others are, one primitive per
  `feat(design-system):` commit, with a story.
- Dependencies: one separate `deps:` commit listing the exact commands.

## Fake backend: one owner per Convex function

`src/backend/fake/handlers/index.ts` spreads every domain's handlers, and a later spread wins, so two domains faking
the same function silently replace each other. A domain registers fakes only for the functions it owns below; for
any other function its tests pass test-local fakes (`createFakeBackend({ handlers: { ...ownerFakes, ...local } })`).

| Convex function | Owner |
|---|---|
| `oauthServer:*`, `deviceAuth:*` (fake world: `approvals` + `deviceAuthCodes` tables), `users:ensureHouseholdForAuthorization` | S1 session |
| `users:getCurrentUser`, `users:ensureMyHousehold`, `selfHost:*` (fake world: `instance` + `instanceClaim` tables), `householdInvites:acceptInvite` | S1 session |
| `agent/onboarding:*` | S2 onboarding |
| `mealSlots:*`, `recipeSearch:searchForPlanning` | S3 plan |
| `shoppingLists:*`, `shoppingItems:*`, `pantryItems:*`, `mealShoppingSync:*` | S4 shopping |
| `recipes:cards`, `recipes:search`, `collections:*`, `importJobs:*`, `activityEvents:list` | S5 library |
| `recipes:getById`, `recipes:getBySlug`, `recipes:dismissImportNotice`, `recipes:update`, `ingredients:*` | S6 recipe |
| `cookLogs:*` | S7 cook |
| `agent/chat:*`, `agent/sessions:*`, `agent/proactive:*`, `agent/proposals:*` (and the fake-only `fake/chat:recordTurn`) | S8 chat |
| `agent/live:*` | S9 voice |
| `households:*`, `householdMembers:*`, `householdInvites:*` (except `acceptInvite`), `bearerAuth:*`, `billing:*`, `agent/preflight:*`, `context/docs:*` | S10 settings + household |

## Action names held by one domain

`join_household` (new account through an invite link) and `accept_invite` (signed in, invite link) are S1's.
Settings' "Waiting for you" offer is `accept_invite_offer` (S10).
