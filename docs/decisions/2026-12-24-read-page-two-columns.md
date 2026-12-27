# The recipe page in two columns

2026-12-24. The two columns were replaced on 2026-12-26 by [one recipe page](2026-12-26-one-recipe-page.md); the editor
stands.

**Context.** On a wide window the recipe page put the title beside the picture and the ingredients under
both, so the picture's height decided how far the ingredients were from the title, and a short
recipe left most of the page empty. Steps were set at the compact 14 px, small for reading across a
kitchen. This replaces the desktop layout in decisions 2 and 15 of
[the Read page on the web](2026-10-04-s6-read-page-web.md).

**Decision.**

- **Two columns from the top**, once the page itself (not the window) is 740 px wide. Left, 320 to
  340 px: title, facts, notices, ingredients. Right: picture, steps, tips, nutrition, history.
  Narrower, as in the pane beside the Plan's list, it is the phone's order in one column.
- **The ingredients stay** beside the steps and scroll by themselves when they are taller than the
  window. They never take the page's scroll away: at their end the page scrolls on.
- **One reading size.** Steps and tips use `text-reading`: 16/24 on desktop, the phone's body on the
  phone. Everything you scan (facts, ingredients, menus) stays compact.
- **A tick has its place kept.** The check's square is always there, so amounts never move.
- **Nothing says it is empty.** A section with no rows is not drawn, History included.
- **The editor is grouped cards**, as on the iPhone: Recipe, Ingredients, Steps, Good to know. An
  ingredient's note opens when you write in its row, and stays open. Return opens the next step,
  Backspace in an empty one folds it away, and removing a row leaves the keyboard on the next one.

**Consequence.** The loading page stands in the same places as the loaded one, so nothing moves when the
recipe or its picture arrives. A recipe with no ingredients and no steps shows its title, facts and
picture; Edit recipe is in the ⋯ menu only.
