# Shopping and Pantry actions: names, confirms and Undo

- Date: 2026-10-04 (S4)
- Context: Plan 1.7 lists Shopping's writes; ADR 0005 reuses backend MCP tool names when the job
  matches. Native removes a line without Undo (long-press Remove) and confirms a section's Remove
  all because "Shopping has no undo". Every backend write here records a change run, and the web
  passes its operation id as that run id.
- Decision: MCP names where the job matches: `toggle_shopping_item`, `add_shopping_item`,
  `delete_shopping_item`, `clear_checked_shopping_items` (whole list, no input),
  `add_pantry_items`, `update_pantry_item`, `remove_pantry_item`. Web-only verbs for what no tool
  does: `clear_checked_items` (one section's checked lines), `check_shopping_items` (Mark all
  checked / Uncheck all), `remove_shopping_items` (a section's Remove all, one run),
  `set_shopping_grouping`, `pantry_out` ("I'm out"), and the + tiles `open_add_item`,
  `open_add_pantry`, `open_from_recipe`. Every destructive write is `confirm: "undo"`: add, remove
  one line, Remove all, Clear, pantry add and remove, and "I'm out" all toast with Undo bound to
  their run. Check-offs, section checks, re-grading a pantry item and the grouping are
  `confirm: "none"` (the row is the acknowledgement).
- Consequence: Removing one line gains an Undo native does not have (better on the web, owner
  ruling 10). Remove all still asks first in the section drawer ("Remove N items", the native
  confirm), then also offers Undo. `clear_checked_items` and `remove_shopping_items` take line ids
  resolved from the list at the moment of the tap, never ids captured when a drawer opened.
  `src/app/catalog.ts` needed no change: it already spreads `shoppingActions`.
