# Onboarding registers only the fakes it owns

- Date: 2026-10-04 (S2)
- Context: The fake backend registers handlers by Convex name and a later spread wins, so two
  packages faking one function replace each other. docs/owners.md (release 59d8069) gives each
  Convex function one owner.
- Decision: Onboarding registers `agent/onboarding:getState`, `agent/onboarding:submitStructuredTurn`
  and `catalog:stats` in `src/backend/fake/handlers/onboarding.ts`. Since S1 and S10 landed, its
  tests use their registered `households:upsertHousehold` and `agent/preflight:getAgentPreflight`
  (web search on = one `agentPreflight` row with `webSearch.configured`). What is not registered
  yet stays test-local in `fixtures/household/onboarding-fakes.ts`, passed as
  `createFakeBackend({ handlers: onboardingTestHandlers })`: `context/docs:read_context` and
  `update_context`, `agent/chat:listMessages` and `agent/proposals:acceptRecommendation` (S8's
  shape), and `recipes:count` (S5).
- Consequence: Onboarding's tests rely on these shapes from the owners' real fakes once merged:
  `listMessages` returns `{messages:[{id, role, model, runId, results, createdAt}]}` and reads the
  `agentChatMessages` rows `submitStructuredTurn` writes; `read_context` returns
  `{docs:[{kind, content, version}]}` and `update_context` checks `expectedVersion`;
  `acceptRecommendation` is idempotent for an accepted card, refuses with
  `ConvexError({error: code})`, marks the card `accepted` in its Chat message, writes the meal
  slot and adds the dinner's groceries to the active list (so "One list for the house" shows them).
