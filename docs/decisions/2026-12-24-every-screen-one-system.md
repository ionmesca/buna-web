# Every screen, one system

- Date: 2026-12-24 (tickets #40, #41)
- Context: Eleven layers each polished one part of the app. Side by side their screens still disagreed: three
  right edges for a list, two rules for when a row's ⋯ shows, tabs that stayed on the iPhone and scrolled
  away here.
- Decision, on a wide window:
  - **One reading column.** A list whose rows end in a fact or a mark is at most 720 px wide (880 until 2026-12-26) from the page's
    left edge: `READING`, or `READING_INSET` for a part already inside the page's margin
    (`src/design-system/layout.ts`). Plan, Groceries, Pantry, the Library's list, Imports and Activity end
    on it. Words start 16 px in and a row's wash stands 8 px off the column's edges. A band's tint is
    inset like that wash and has no lines (2026-12-25).
  - **Extra width is a second column, never a gap.** Groceries' "Already in your pantry" stands beside the
    list at every width from 780 px of pane, and what is left over goes past it.
  - **A row's ⋯** stands in the last lane, or just before the mark that ends the row, and keeps its place. A
    pointer finds it by resting on the row, the keyboard by reaching it, a finger always sees it (`row-more`
    in `recipes.css`). It holds the rows of the list's one right-click menu (`PointerMenu`).
- Decision, on a phone:
  - **The room's row stays.** Plan's and Shopping's tabs with their controls, and the Library's search with
    its chips, are pinned under the title (`PinnedRow`), as on the iPhone. The row takes over the bar's
    scroll edge. Every room's first heading starts at the same height.
  - **Reconnecting stands under a room's title and pinned row.** The iPhone's banner lies over its title bar.
    Here the title and the pill leave it no room. A deep page's bar does, so there it stays in the bar. The
    page slides down to make room for it, so at rest it covers nothing.
- Decision, everywhere:
  - **An action that asks first is not running until the answer is yes**, so nothing says "Saving…" or
    "Deleting…" behind its question.
  - **The chosen part of a switch is lighter than its track**, in dark too (`thumb-surface`).
- Consequence: a new list takes the column and the menu from these parts and sets no width or ⋯ rule of its
  own. This replaces the last line of `2026-12-24-phone-frame-as-on-iphone.md`, where the tabs scrolled away.
