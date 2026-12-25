# The iPhone app leads the design

2026-12-24.

**Context.** Web drifted from the iPhone app in small ways: the same thing had one colour there and
another here, and sheets a screen mounted on demand appeared and vanished in one frame.

**Decision.** Each component starts from its iPhone original. Where web drifted without a recorded
reason, it goes back. Where the iPhone has no answer (hover, keyboard, wide screens), web extends its rules.

First pass:

- **Sheets arrive and leave.** Base UI starts an overlay mounted already open in its final state, and an
  unmounted one cannot play its exit. The roots of Drawer, Dialog and AlertDialog now open just after
  they mount (`useOverlayOpen`), so call sites do nothing. A sheet whose parent draws it only while a
  value exists is wrapped in `HoldOpen`, which keeps it, and the last value it showed, until its exit
  has played. A leaving sheet takes no taps
  and no keys, so a second Enter never runs its action again.
- **Green** is the committing act, the chosen option or the finished thing. Saving an edit, creating a
  collection from the picker and closing the token dialog are ordinary ink. Chosen chips are green.
  Headline words are ink.
- **Blue** is something waiting for you, or live. Counts are blue (`CountBadge`). An applied filter is
  the filled funnel alone, with no dot.
- **Yellow** marks a chat receipt that needs attention. A failed chat turn stays quiet ink beside its
  sentence.
- **Cook.** Between dishes, one solid green (Start and the dish) under a light mark. The evening dots put
  the strong green on the dish being cooked. A cooked dish is the same green at 45%: the iPhone's pale
  surface green is 1.1:1 on the page here, fainter than a dish not started (noted for native). A finished timer says which one it was ([Cook](2026-12-24-cook-steady.md)).

**Consequence.** The import review dialog still emptied while it closed: its editor holds the route's
unsaved-edits guard, so it needed its own change ([one sheet](2026-12-24-one-sheet.md)).
