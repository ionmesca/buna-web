# Recipe core: menu rows, URLs, still-need match and Mark as made

- Date: 2026-10-04 (S6)
- Context: The Read page mirrors native `main` (owner ruling 1: RecipeReadView, RecipeBody,
  RecipeMenu, RecipeDetailStore). A few native mechanics do not carry to the web as they are, and
  the P0.3 menu stub had to grow to say which rows write and which open something.
- Decision:
  1. `recipeMenuItems(context)` returns native's rows in native order. A row either names an action
     the runner runs (`set_slot_status`, `remove_slot`, `file_recipes`, `unfile_recipes`,
     `add_cook_log`, `delete_recipe`, `restore_recipe`, `destroy_recipe`) with its input, or says
     what it opens (`collections`, `share`, `edit`). `delete_recipe` and
     `restore_recipe` take `{ id }` (the MCP input); `destroy_recipe` takes `{ id }` too.
     `accelerator` marks the long-press subset (everything but Share and Edit).
  2. The Read page's URL is `/recipes/<id or slug>?slot=<slotId>&dish=<dishId>`; a slug (from a
     heybuna.com link) reads through `recipes:getBySlug`. `open_recipe` builds it (`recipePath`).
  3. Add to plan from a recipe is `plan_recipe`, a navigation to Plan's add-meal sheet with the
     recipe chosen (`/plan?sheet=add-meal&recipe=<id>`, where `open_add_meal { recipeId }` opens;
     superseded the first idea of a picker over the Read page, see the Read page decision 13).
  4. "+" tiles and shortcuts act on the recipe on screen: the Read page publishes screen context
     `recipe = { recipeId, title, slotId?, dishId?, missing }`; `add_missing_to_list` and
     `plan_recipe` default to it and stand down for a planned meal (the plan owns its list).
  5. The still-need match folds slug dashes to spaces before comparing names, so an ingredient
     stored as `olive-oil` meets a pantry row shown as "Olive oil". Native compares them raw and
     only matches such rows by taxonomy id.
  6. `add_cook_log` (Mark as made) is the MCP tool's name, so its idempotency class is `none` (the
     MCP tool does not promise it). It still sends the operation id as `idempotencyKey`, so a
     person's retry of the same intent writes one log; the runner just never retries it on its own.
  7. "last cooked 2 weeks ago" counts calendar days in local time (native counts 24-hour periods,
     so a dinner last night at 21:00 read "today" at 18:00).
- Consequence: S3 hosts the picker (its add-meal sheet, which takes a recipe) and defines
  `remove_slot`; S5 defines `file_recipes`, `unfile_recipes`, `delete_recipe`, `restore_recipe`,
  `destroy_recipe` and the collection picker;
  S7 reads `slot` and `dish` from the same URL shape. A menu row whose action is not in the
  registry is hidden by the UI, never shown dead.
