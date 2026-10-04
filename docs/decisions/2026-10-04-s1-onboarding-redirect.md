# A household that has done nothing yet is sent to onboarding

- Date: 2026-10-04 (S1)
- Context: Native starts its first session inline in Chat. The web has an onboarding route (S2), and
  the claim should land the new owner there (plan S1).
- Decision: After a claim the page goes to `/onboarding/welcome`. The gate also sends a signed-in
  household whose `agent/onboarding:getState` is a first session with no answers yet
  (`isFirstSession && quickSet === null`) to `/onboarding/welcome` from any app page except
  `/onboarding/*` and `/settings/*`. Unknown or failed state never redirects.
- Consequence: S2's Skip must write a structured turn (`agent/onboarding:submitStructuredTurn
  { skipped: true }`), which records an answer and a chat message, or the person is sent back to
  onboarding. If S2 names its first step differently, change `ONBOARDING_ENTRY` in
  `src/domains/session/rules.ts`.
