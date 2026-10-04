# Route stubs carry layout only

- Date: 2026-10-04 (P1)
- Context: Ten screen packages rebase on the shell and own their screens' search params and guards.
- Decision: Every URL in PLAN 1.8 has a stub file. A path is a framed room, a signed-in cover
  (Cook, Done, onboarding) or a bare public page (sign-in, claim, join, a shared list, setup);
  `placeOf` in `src/shell/rooms.ts` is the single answer. Stubs declare no `validateSearch` and no
  household guard: S1's `SessionGate` slot decides who may stand in a framed or cover page.
- Consequence: A screen package owns its route file outright, including search validation.
