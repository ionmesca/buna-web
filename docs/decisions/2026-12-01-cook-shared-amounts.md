# A line two steps share says "in all" in Cook

- Date: 2026-12-01 (Cook step chips)
- Context: Without a fresh preparation graph, a step's chips show its linked ingredients with the
  ingredient list's amount, which is the whole recipe's. When two steps use the same line, both
  chips claimed all of it: a household's Moroccan sweet potato soup asked for "a splash of vegetable
  broth" in step 3 and the chip read "500 ml", the amount for the whole pot. On 1 Dec the backend's
  step matcher started linking more of what a step names (plurals, stock and broth, "the spices"),
  so lines shared by two steps became more common.
- Decision: On the fallback path (no fresh graph), a chip whose line is linked by more than one step
  reads its amount with "in all": "500 ml in all", "about 1 tsp in all". A line only one step links
  keeps its plain amount. The preparation graph path is unchanged: it already gives each step its
  own share. Native makes the same change (buna-native, `StepIngredientChip.scoped`).
- Consequence: A cook never reads a recipe's total as the amount for this step. The rail still
  lists the totals. Per-step shares for recipes without a graph would need the backend to split
  amounts, which it does not do.
