# The Cook URL names the dish on screen; the dinner continues from it

- Date: 2026-10-04 (S7)
- Context: Plan 1.8 gives `/recipes/$recipeId/cook?slot=&step=` and `/recipes/$recipeId/done?slot=`.
  Native opens a dinner of several dishes on its first dish even from dish 2 (brief call 15.13).
- Decision: the meal travels as the Read page's two parameters, `slot=<slotId>&dish=<dishId>`
  (S6's `recipePath`, Lead ruling 2026-10-04), so the menu, Cook entry and Done agree on the dish:
  `/recipes/$recipeId/cook?slot=&dish=&step=` and `/recipes/$recipeId/done?slot=&dish=`. A `dish`
  without a `slot` is dropped. `step` is 1-based.
  Cook cooks the dish the URL's recipe names; the next dish is the first still to cook after it in
  the meal's order, wrapping to the top (`mealQueue`). Skipped dishes are not offered.
- Consequence: Deep links and reloads always land on the dish the URL says, which a route can
  only honour this way. Logged against native for the owner's look; behaviour is otherwise native.
