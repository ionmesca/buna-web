# The meal sheet's quiet card, and the menu under the finger

- Date: 2026-12-24 (ticket #53)
- Context: The meal sheet stacked up to seven full-width lines of near-equal weight, so nothing said which
  one to press. The meal's menu opened from the screen's corner on a phone, whichever row was held.
- Decision:
  - The sheet has one green button and one second button. Start cooking, Swap, Move and View recipe are
    rows of one card under them, label left and glyph right, in the order and words they had. Remove stays
    last, apart. Native still draws these as separate quiet lines; its ActionDrawer already has the card.
  - The meal sheets (meal, swap, move) keep a 20 px margin, `--sheet-inset` on `DrawerContent`. Every
    other sheet keeps 16.
  - "I cooked it already" turns the open sheet into "How was it?": the old part fades out where it stood
    and the sheet takes its new height, from whatever height it has at that moment. Under reduced motion
    only the fade is left.
  - A long press and a right-click open the same menu as ⋯, at the finger or the pointer. The lift of the
    finger that opened it is not a press (`ContextMenuTrigger`).
  - "Adding…" covers what is kept under it, but leaves the title and ✕ in reach. Native covers those too;
    on the web a lost connection can hold the answer for longer than a person wants to wait.
- Consequence: Shopping's rows get the same long press, because the fix is in the shared primitive.
