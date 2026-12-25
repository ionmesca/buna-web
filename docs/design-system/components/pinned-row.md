# PinnedRow

**Purpose.** The row a room keeps in reach under its title on a phone: Plan's and Shopping's tabs, the
Library's search. Native `safeAreaInset(.top)` under the TopBar.

**Props/data.** `children`, `className?` (its padding; a row inside a padded page also takes the page's
margin back, so its ground runs from edge to edge).

**States.** At the top of the page the first row under it is crisp. Scrolled, the rows dissolve under it: it
takes over the bar's scroll edge (`scroll-edge` in `recipes.css`). On a wide window it is a plain row that
scrolls away, and the bands under it pin there instead.

**Accessibility.** The page's scroll padding leaves room for it, so what takes the focus is never under it.

**Path.** `src/design-system/components/PinnedRow.tsx`. It rests at `--top-bar-height` (`app.css`), the height
`ScreenFrame`'s bar has too.
