# ListMotion

**Purpose.** The one motion of a list: a row that is added, removed, moved to another section or cleared never
snaps. Native's `withAnimation(.snappy(0.3))` around every change to a list.

**Props/data.** `order` (what is where: each row's key, with its section when that can change), `scope?` (the
question the list answers: a search, a filter, a view), `layout?` (`"column"`, the default, or `"grid"`),
`className`, `children`. A card that is as tall as its list wears `{...listCard}`. Each part that moves wears `{...listItem(key)}`: rows, and headings and dividers under a
key that starts with `#`. A list may stand inside another list's part. No two parts of one list share a key: a
twin is an error while developing and in every browser test and story.

**States.** At rest it costs nothing: no listener, observer or component per row.

**Motion.** It runs only when `order` changes, so the first paint, a tick and a resize never move.
- Column: a row that leaves folds shut where it stood while the rows under it slide up; one that arrives unfolds;
  one that changes places crosses the others. `--dur-snappy-selection`, `ease-snappy`, transform, clip and opacity.
- Grid: a card fades and shrinks to `--press-scale` where it stood; its neighbours slide to their new places.
- A list inside another's part plays only what moved in it; the list around it carries the part.
- A card (`listCard`) keeps its edge on its rows: its height goes with them, and at the end of a page the page
  follows it instead of jumping.
- A new change starts from what is on screen, so quick removals and Undo never jump or wait.
- Only what is in the window moves. A change out of sight plays nothing and the page holds still.
- A new `scope` is another list and appears at once.
- Reduced motion: rows change at once, a new row fades in 150 ms.

**Actions.** None of its own.

**Accessibility.** A row that left is out of the accessibility tree and the tab order in the same commit; only its
picture folds away. Focus that would be lost goes to the same control of the next row, else the one before, else
the list, and shows its ring only when the keyboard was in use. Someone who has since pressed or focused another
part of the page, or only scrolled with a finger on the row, keeps what they have.

**Path.** `src/design-system/components/ListMotion.tsx`, `list-motion.ts` (the playing), `list-spots.ts` (the
arithmetic), `list-card.ts` (the card around it). Stories: `Components/ListMotion`.

**Web-transfer notes.** Use a key that survives the move, or the row leaves and arrives instead of crossing. Do
not animate a row's own entrance or exit on top. A long list still pages itself; a further page is a new `scope`.
