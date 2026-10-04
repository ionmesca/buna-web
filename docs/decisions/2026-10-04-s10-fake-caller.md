# The fake backend's signed-in person is a row, not an auth session

- Date: 2026-10-04 (S10)
- Context: The fake backend has no auth: handlers get `{ db, now }`. Household and Settings reads
  depend on who is asking (owner checks, "(you)", offers addressed to an email, the instance owner).
- Decision: The fake treats the `userId` on the one `fakeSession` row as the signed-in person,
  else the first household owner on record (`callerId` in `src/backend/fake/handlers/household.ts`).
  `seedSettings(db, seeded, { signedInAs })` writes that row; the instance claim lives in an
  `instanceClaim` row and the server-key flags in an `instanceEnv` row. Tests switch person by
  seeding a different `signedInAs`.
- Consequence: Other packages' fakes that need "who is asking" can import `callerId` from the
  household handlers file (S1 may want it for `users:getCurrentUser`).
