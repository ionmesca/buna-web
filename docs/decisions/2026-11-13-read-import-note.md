# The import's note on the Read page

- Date: 2026-11-13 (Read page)
- Context: Every share now saves as a normal, complete-looking recipe (owner ruling, 11 Nov 2026).
  When the import had to do more than read its source, the backend leaves one note on the recipe
  (`recipes.importNotice.kind`): it wrote the steps (`steps_written`), the source had no method
  (`method_missing`), or it estimated the amounts (`amounts_estimated`, added 13 Nov). Native shows
  it as `ImportNoticeCard` (BunaNative/Screens/RecipeReadView.swift) with Edit, Archive and a close
  that calls `recipes:dismissImportNotice`. The Read page shows no import-readiness line (owner
  ruling, 12 Nov), so this note is the only sign.
- Decision: The Read page draws the same card in the same place, under the title, facts and
  household line and above a planned meal's context, with native's three messages word for word.
  It is a muted card at the row radius, the attention glyph in warning ink, ordinary-ink actions
  (nothing commits, so no green). Close ("Close note") runs the action `dismiss_import_notice`
  (`confirm: "none"`, idempotent by nature): the card leaves at once (optimistic), the backend
  records the close for good, and a failed write brings the card back with the runner's failure
  line. Archive asks "Archive this recipe?" in the ⋯ menu's words, runs `delete_recipe`, and
  leaves the page, as the menu's row does. A closed note, or a kind this app does not know, draws
  nothing.
- Edit (added 2026-11-20): the card now has native's Edit before Archive, opening the recipe editor
  (docs/decisions/2026-11-20-recipe-editor.md). Until then it was left out, because the web had no
  editor and a button that opens nothing is never drawn.
- Picture (changed 2026-12-26): a small photo of a tasting spoon on cream takes the glyph's place, 80 px
  in the card's corner; the card's corners follow the photo's, the row radius plus the gap between them
  (docs/decisions/2026-12-26-photos-on-cream.md).
- Contract: `recipes.js:dismissImportNotice` was added to `inputs/function-spec.json` from the
  backend source (args `{ id }` plus the household auth args, returns `{ success: true, id }`)
  without a full `inputs:refresh`, which needs the maintainer's local backend. The next full
  refresh reproduces the entry.
- Consequence: Archive appears on a live recipe only (not on an archived one). The fake backend
  closes notes too, and the fixture's Instagram soup carries an open `steps_written` note, so the
  dev build and the Read page's browser tests show it.
