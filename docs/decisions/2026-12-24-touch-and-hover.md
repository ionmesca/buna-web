# One way to answer a finger, one way to answer a pointer

- Date: 2026-12-24 (ticket #60)
- Context: Rows darkened, scaled or did nothing under a finger depending on the screen; hover replaced a
  card's fill with a see-through one; four squares, three aisle maps and four time formatters drew the
  same ingredient and the same hour and a half in different ways; icon-only buttons had no visible name.
- Decision:
  - Full-width rows dim (native RowHighlight), never scale and never change ground. Cards, chips and small
    controls take 0.96 (native PressableScale). Hover is a wash laid over the ground, only for a pointer.
    All of it is CSS in `styles/recipes.css`.
  - The row title is 600 on the desktop too, as on the phone. The sidebar's items stay 500.
  - Green words and checks on a neutral ground use `affirmative-ink`: the brand green mixed with the text
    colour until it passes 4.5:1 on every ground in both themes. Native's own green is 3.17:1 on a dark card.
  - Photos shimmer after the 150 ms grace, then fade in. A cached photo does neither.
  - One tooltip for the whole app, by delegation, for names that already exist. Never on touch.
- Consequence: a new row or card takes a class, not a set of utilities. Shortcuts show only where a button
  states one with `shortcut`.
