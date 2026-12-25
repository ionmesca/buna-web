# Menus rise from the thumb

2026-12-24.

**Context.** On the phone some menus rose as a sheet and others dropped from the top of the screen, out of
reach. Most screens wrote their rows twice, once as a drawer and once as a menu, and the two had
drifted. The Plan and the Library each had their own filter.

**Decision.**

- **One menu.** `components/AdaptiveMenu.tsx` takes the rows once: a titled sheet below 700 px, a menu on the
  control above. The per-screen copies are gone.
- **The phone's title names the thing** (a recipe, a person, a setting), because the sheet covers it.
- **Destructive is last, not in a card of its own.** That is the iPhone's rule: a card marks a subject.
  The desktop menu, which has no cards, puts a line before it.
- **One filter.** `components/FilterDrawer.tsx`, with the iPhone's parts, for the Plan and the Library.
- **Sheets hand over.** When a row opens another sheet, the first waits until the second covers it. The sheet
  does this itself; no caller times anything.
- **Remove all items** asks in the shared confirm instead of a second page inside the menu.

**Consequence.** A new menu is a list of rows. Menus opened by a right click stay menus.
