# No household means an empty list for a person the backend knows

- Date: 2026-10-04 (S1)
- Context: Native's HouseholdGuard treats `householdMembers:listHouseholdsForUser` returning `[]` as
  "no household". On the web the better-auth session can say "signed in" a moment before the Convex
  client has its token, and the same query answers `[]` for a request it cannot tie to anyone.
- Decision: The gate shows "This account has no household" only when the list is empty AND
  `users:getCurrentUser` names the person. Until both answer, the app renders (no spinner on the
  happy path, as native). A failed read never trips the recovery screen, and never clears it
  either: while a read fails, the gate keeps the answer last confirmed for the same account
  (`heldMembership`, as native keeps its previous state). `/settings/account` stays
  reachable with no household, so "Delete this account" works.
- Consequence: No false recovery flash after sign-in. Copy and actions are native's verbatim.
