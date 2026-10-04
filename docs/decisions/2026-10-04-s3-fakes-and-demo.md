# Plan's fakes, and what they share with the Library

- Date: 2026-10-04 (S3)
- Context: The fake backend needs the calendar reads and writes, and the add-meal picker needs
  `recipes:list` and `recipes:search`, which the Library package may also fake.
- Decision: `src/backend/fake/handlers/plan.ts` (reads) and `plan-writes.ts` (writes) implement the
  calendar functions with the backend's answers: version-conflict envelopes, the cooked-first
  refusal for feedback, `cooked_protected`, change rows for Undo. They also define `recipes:list`
  and `recipes:search` in the lean shape. `fixtures/household/plan.ts` seeds a Plan around a given
  day (empty week two, a dinner in week three, a dinner of two dishes, unmarked past meals).
- Consequence: If the Library package defines the same two recipe functions, keep one at merge:
  the richer one, as long as it still answers `lean`, `limit`, `query` and drops deleted recipes.
  The demo runtime (`src/backend/fake/demo.ts`) does not seed the Plan; calling `seedPlan` there
  is a one-line change for its owner.
