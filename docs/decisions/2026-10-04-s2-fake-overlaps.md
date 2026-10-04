# Onboarding's fakes that other packages may also define

- Date: 2026-10-04 (S2)
- Context: The fake backend registers handlers by Convex name; when two packages define the same
  name, the later spread in `src/backend/fake/handlers/index.ts` wins.
- Decision: Onboarding defines, shaped like the backend and reading the backend's table names:
  `agent/onboarding:getState` (also S1), `agent/onboarding:submitStructuredTurn`,
  `agent/proposals:acceptRecommendation`, `agent/chat:listMessages` (likely S8),
  `context/docs:read_context` and `update_context` (likely S10), `households:upsertHousehold`
  (likely S10), `recipes:count` (likely S5), `catalog:stats` and
  `agent/preflight:getAgentPreflight` (likely S8). They live in
  `src/backend/fake/handlers/onboarding.ts` and `onboarding-context.ts`.
- Consequence: At merge the Lead keeps one definition per name. Onboarding's tests need:
  getState's `isFirstSession` from `mealSlots` + `agentChatMessages`; listMessages returning
  `{messages:[{id, role, model, runId, results, createdAt}]}`; read_context returning
  `{docs:[{kind, content, version}]}` with `update_context` checking `expectedVersion`.
