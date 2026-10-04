# A suggested meal's menu offers "Keep this meal"

- Date: 2026-10-04 (S3)
- Context: Native has no menu entry to accept the agent's suggestion: the row's circle accepts it.
  The web prototype's menu has "Keep this meal", and on the web the menu is where a keyboard or
  agent user goes first.
- Decision: The meal menu of a suggested meal starts with "Keep this meal" (`set_slot_status`
  accept). Everything else in the menu follows native (`rules.ts` `mealMenu`).
- Consequence: Accepting is reachable without the pointer. If native later adds the entry, use
  the same words.
