# The Plan keeps one reading width on a wide window

- Date: 2026-12-24 (ticket #53)
- Context: On a 1440 or 1920 window a meal's title sat on the left and its time and circle a hand's width
  away on the right, so the eye lost the line between them. The day bands ended on a third edge, the tabs
  row on a fourth. Native has no wide list to follow.
- Decision:
  - Setup card, day bands and rows share one column, at most 720 px wide (880 until
    2026-12-26), from the left edge
    (`READING` in `src/design-system/layout.ts`, which the Library's lists keep too). A narrower pane uses all of its width.
  - A band is a tint inset like a row's wash, with no lines (2026-12-25; it used to run to the pane's
    edge between two hairlines). Its dish count ends where the times end,
    and its + stands over the circles.
  - The tabs and the toolbar stand in the page's header (2026-12-26, page-card-and-panel), in the list
    and the grid alike, so the List/Grid switch never moves under the pointer. The grid itself uses the full width: its days are columns, not lines to read across.
- Consequence: a new part of the Plan's list takes `READING`, and does not set a width of its own.
