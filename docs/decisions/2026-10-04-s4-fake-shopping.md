# The fake Shopping backend is three files, and its exclusions are a seed flag

- Date: 2026-10-04 (S4)
- Context: `src/backend/fake/handlers/shopping.ts` is S4's, the handlers index (P0.3's) registers
  only `shoppingHandlers`, and a `.ts` file may hold 300 lines. The real "Already in your pantry"
  is computed from planned meals against pantry staples, which the fake has no plan for.
- Decision: `shopping.ts` (list and line writes) merges `pantryHandlers` from
  `shopping-pantry.ts`; both share `shopping-shared.ts` (version rule, run ids, the open list), so
  the index is untouched. A fake exclusion is a live pantry row the seed flags `excluded: true`.
  "I'm out" depletes the row and inserts its line under one run; the fake change log reverses both.
- Consequence: Exclusions on the fake do not react to Plan changes; contract tests on the local
  backend are where the real computation is exercised.
