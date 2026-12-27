# The add-meal picker reads the Library, not the planner's search

- Date: 2026-10-04 (S3)
- Context: Native's add-meal sheet shows recently cooked recipes, the Library, and a search. The
  backend's `recipes.searchForPlanning` returns no images. `recipes.list` (lean) and
  `recipes.search` both return the photo, the time and `lastMadeAt`.
- Decision: Browsing reads `recipes.list { lean: true, limit: 60 }`; "Recent" is the four most
  recently cooked; typing switches to `recipes.search { limit: 20 }`. A quick meal by name is
  `replace_slot` with a `title`. Deleted recipes are dropped at the schema edge.
- Since 2026-12-27 browsing reads `recipes.cards` and the search passes `lean: true`: the same rows,
  from a small record beside each recipe.
- Consequence: Rows show the same photo or plate as the Library. A household with more than 60
  recipes finds the rest by typing.
