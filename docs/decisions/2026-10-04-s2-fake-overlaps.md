# Onboarding registers only the fakes it owns

- Date: 2026-10-04 (S2)
- Context: The fake backend registers handlers by Convex name and a later spread wins, so two
  packages faking one function replace each other. docs/owners.md (release 59d8069) gives each
  Convex function one owner.
- Decision: Onboarding registers `agent/onboarding:getState`, `agent/onboarding:submitStructuredTurn`
  and `catalog:stats` in `src/backend/fake/handlers/onboarding.ts`. What it borrows from other
  owners (`context/docs:read_context` and `update_context`, `households:upsertHousehold`,
  `agent/preflight:getAgentPreflight` from S10; `agent/chat:listMessages` and
  `agent/proposals:acceptRecommendation` from S8; `recipes:count` from S5) is test-local in `fixtures/household/onboarding-fakes.ts`, passed as
  `createFakeBackend({ handlers: onboardingTestHandlers })`.
- Consequence: Onboarding's tests rely on these shapes from the owners' real fakes once merged:
  `listMessages` returns `{messages:[{id, role, model, runId, results, createdAt}]}` and reads the
  `agentChatMessages` rows `submitStructuredTurn` writes; `read_context` returns
  `{docs:[{kind, content, version}]}` and `update_context` checks `expectedVersion`;
  `acceptRecommendation` is idempotent for an accepted card, refuses with
  `ConvexError({error: code})`, marks the card `accepted` in its Chat message, writes the meal
  slot and adds the dinner's groceries to the active list (so "One list for the house" shows them).
