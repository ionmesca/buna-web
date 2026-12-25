# The Library, Imports and the review read as one set

- Date: 2026-12-24 (ticket #55)
- Context: A recipe card, an import card, an import row and the review each had their own type sizes, tiles and
  marks. Covers could show empty panes. On a wide window the list's facts drifted to the far edge and every card
  wore a ⋯. A ready import had no way off the list but to be saved.
- Decision:
  - The iPhone's sizes everywhere: row title over subtitle, 56 px tiles on the phone, 20 px margins, no rules
    between rows. One text part serves both cards (`CardText`), one picture serves every import (`SourcePicture`).
  - A row on Imports that wants the person wears one mark, always "Review", as on the iPhone. Its colour says how
    much it matters and its line says why. Others end in a quiet glyph: working, waiting, saved.
  - A ready import has Remove from Imports in its menu, as every row does on the iPhone. A recipe goes with it, so
    it asks first.
  - A cover shows as many panes as it has pictures. A photo that fails is left out. An empty shelf wears its glyph.
  - The review is made of the recipe editor's cards, now in the design system.
  - Desktop, where native has nothing to follow: columns grow to about six across before there are more of them; the
    list, Imports and Activity keep the Plan's reading width; the ⋯ appears under the pointer or the keyboard; a
    right-click opens the same menu. On touch the ⋯ on a photo stays, and a long press opens the menu too.
  - Imports' closing note keeps only its last sentence. The rows show the rest.
- Consequence: the pointer menu is one per list, never one per card (`PointerMenu`), so a long Library pays nothing
  for it. A skeleton is built from the same `layout.ts` as what it stands in for.
