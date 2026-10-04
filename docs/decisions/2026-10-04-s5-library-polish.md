# Library polish: where the web leaves native on purpose

- Date: 2026-10-04 (S5, polish round F60 to F66)

## Activity keeps to the Library

- Context: Native's Activity shows the household's whole audit feed verbatim: "Toggled shopping
  line", "Calendar slots upserted", eight identical "Added shopping item" rows, actors such as
  `system`, `unknown` and `e2e-seed`. A fresh account produces `system` rows during onboarding.
  The page's own empty copy promises "Changes to your library show up here".
- Decision: The list keeps rows about recipes (cooks included), collections and what is filed in
  them. A row names a person or a connected app as the feed names them, `agent` reads "Buna", and
  the backend's own writers (`system`, `unknown`, a blank actor, a lowercase machine slug) name
  nobody, so the row shows only its time. A page whose rows are all dropped advances on its own,
  as an unreadable page already did.
- Consequence: Shopping, Plan and pantry changes are no longer listed anywhere on the web. If the
  household needs that history, it gets its own surface, not a return to the raw feed.

## Drawings on three more empty states

- Context: Owner ruling 1 says empty states use doodles. Native places five drawings and uses
  glyphs on No matches, the empty Imports page and the recipe Not found page.
- Decision: The web draws them: No matches is the colander, Imports is the kitchen clock, Not
  found is the clean plate, at the standard 96 px size.
- Consequence: Native keeps its glyphs on these three until it adopts the same drawings.

## Imports, empty, starts an import

- Context: Native's empty Imports copy ("Share a recipe or paste a link") describes the iOS share
  sheet, which a browser does not have, and the page had no way to start an import.
- Decision: The copy reads "Paste a link to a recipe. It shows up here the moment it starts." and
  an "Import from a link" button opens the import sheet on the page, so the new import lands in
  view.

## List or Grid is a two-segment switch

- Context: The Library's single flipping glyph showed a three-line list icon in grid view, which
  reads as a menu. Plan already asks the same question with a list | grid segmented switch.
- Decision: The Library uses the same switch, pressed segment filled: in the desktop header beside
  Activity, in the search row on a phone. The desktop search field stops at 520 px.
