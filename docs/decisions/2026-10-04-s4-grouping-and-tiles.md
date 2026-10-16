# Shopping grouping lives on the list and in the URL; the + tiles open drawers by URL

- Date: 2026-10-04 (S4)
- Context: Native keeps By aisle / By recipe on the list (`layoutConfig.groupBy`) so it follows
  the household across devices. Plan 1.8 puts `group=aisle|recipe` in the Shopping URL. The + sheet
  runs actions with no input, but adding needs a typed name. Native's tiles reorder per tab
  (Groceries leads with Add item, Pantry with Add to pantry) and include Check receipt.
- Decision: The screen shows `?group=` when present, else the list's stored grouping. Switching
  writes both: the URL (so the view is linkable) and `set_shopping_grouping` (so the choice
  persists like native). The + tiles are navigation actions: Add item opens
  `/shopping?sheet=add-item`, Add to pantry opens `/shopping?tab=pantry&sheet=add-pantry` (the new
  item lands where the person can see it), From a recipe opens `/library`. Tile order is fixed
  (Add item, Add to pantry, From a recipe) because a tile's order is static metadata.
- Consequence: Gap: the per-tab tile order is not on the web tonight. The Check receipt tile (the
  Chat photo door) came with Chat photos (2026-10-16-s8-chat-photos.md), as a fixed fourth tile.
