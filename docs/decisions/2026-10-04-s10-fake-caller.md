# The fake backend's signed-in person is the `fakeSession` row

- Date: 2026-10-04 (S10; revised after the Lead's one-owner-per-function rule, docs/owners.md)
- Context: The fake backend has no auth: handlers get `{ db, now }`. Household and Settings reads
  depend on who is asking (owner checks, "(you)", offers addressed to an email, the instance owner).
  S1 owns `users:getCurrentUser`, `selfHost:*` and `householdInvites:acceptInvite` in the fake.
- Decision: One convention for every fake (S1 adopted it): the `userId` on the one `fakeSession`
  row, else the first household owner on record (`callerId` in
  `src/backend/fake/handlers/household.ts`). Invites record their inviter as `invitedBy`, the claim
  as `instanceClaim.claimedBy` and the edition in an `instance` row, as S1's fakes read them.
  S10 no longer registers S1's functions; its tests and shots run on
  `fixtures/household/settings-fakes.ts` (`settingsWorldHandlers` = the registry plus stand-ins
  written to S1's conventions). `selfHost:setupStatus` has no S1 fake yet: the stand-in reads the
  key flags from an `instanceEnv` row.
- Consequence: S1 should add `selfHost:setupStatus` to its fake (the stand-in shows the shape) and
  drop `householdMembers:listHouseholdsForUser`, which the owners table gives S10. Until then the
  demo runtime (`VITE_FAKE_BACKEND=1`) has no setup status, and This Buna shows its error state.
