# The page is a card, and a recipe opens beside its list

- Date: 2026-12-26
- Context: On the desktop the page ran to the window's edges, a recipe opened from the Library took the
  whole page and the list with it, and each screen placed its tabs, filters and buttons its own way.
  Native has no frame this wide to follow.
- Decision:
  - **Cards on a table** (`src/shell/cards.tsx`). The page is a card that scrolls by itself, with a strip of
    the table under it. The strip holds Ask Buna, right under where it opens; the sidebar no longer does.
  - **A recipe beside its list** (`ListDetail`, `ReadBeside`). In the Plan, the Library and a collection a
    plain click opens the recipe in a second card at the right (`?read=`), another one takes its place, and
    ×, Escape or Back closes it. Cook and Done opened from there lead back there. With less than 56rem for
    the two of them the card covers the page. A phone opens the recipe's own page, as native does.
  - **One card at the right.** A recipe takes Ask's place. Ask comes over a recipe and leaves it as it was.
  - **One header row.** The title, then the tabs, then what the list can do, at the page's end. Its line
    shows once something has scrolled under it.
  - **One width for lists**, 45rem (`READING`), with a card beside them or not: rows never stretch.
  - **How it moves** (`beside-motion.ts`). The page takes its new width once, under the coming card. Rows stand
    still and what is at their end slides with the edge. A grid changes its columns, so the new
    ones are there at once and the old ones fade off over them (never both half there, which emptied the
    page), while the pressed card glides and keeps its height on the screen. Only `transform`,
    `translate` and `opacity` move.
- Consequence: a new list screen with something to open uses `ListDetail`, marks what stands at a row's end
  with `data-end`, and gives its tabs to `ScreenFrame` instead of drawing a row of its own. What measures
  the page's height uses `--page-height`, not `100dvh`; what floats at the window's foot adds
  `--content-bottom`.

## Later the same day: a recipe always has its list

- Decision: on the desktop `/recipes/<id>` opens the recipe beside the list on screen, else beside the
  Library, and a planned meal's beside the Plan (`src/shell/beside-its-list.ts`). The router is told, not the
  route: a redirect in the route makes every phone's slide wait on an empty page. With a recipe open the
  arrows go to the next one (`src/shell/stepping.ts`), by rows in a grid; with the focus in the recipe Up
  and Down scroll it.
- Consequence: link to `/recipes/<id>` everywhere and let the frame decide. What opens beside a list wears
  `data-opens-beside`.
