# Plan's fakes, and the Library's recipe reads

- Date: 2026-10-04 (S3)
- Context: The fake backend needs the calendar reads and writes. The add-meal picker also reads
  `recipes:cards` and `recipes:search`, which `docs/owners.md` gives to the Library package.
- Decision: `src/backend/fake/handlers/plan.ts` (reads), `plan-writes.ts` (writes) and
  `plan-cook-log.ts` (the cook count side effect) fake `mealSlots:*` with the backend's answers:
  version-conflict envelopes, the cooked-first refusal for feedback, `cooked_protected`, change
  rows for Undo, and one cook-count move per dish per request id. Plan registers no `recipes:*`
  fake; its tests pass `pickerRecipeFakes` from `fixtures/household/plan.ts` on top of
  `fakeHandlers`. `fixtures/household/plan.ts` seeds a Plan around a given day (empty week two, a
  dinner in week three, a dinner of two dishes, unmarked past meals).
- Consequence: The picker's real fakes come from the Library at merge; they must answer `lean`,
  `limit` and `query` and drop deleted recipes. The demo runtime (`src/backend/fake/demo.ts`) does
  not seed the Plan; calling `seedPlan` there is a one-line change for its owner.
