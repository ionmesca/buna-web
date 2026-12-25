# SwipeRow

**Purpose.** A row whose one action a finger also reaches by swiping it left. Native `.swipeActions`.

**Props/data.** `action` (`label`, `icon`, `onAction`), `children` (the row on the page's own ground), `className`.

**States.** At rest, following the finger, open (80 px of the button), acting. One row is open at a time: a press
outside, a scroll or a tap on the row closes it.

**Motion.** The row is under the finger without delay, and settles on `--dur-snappy-selection`, `ease-snappy`. Let go
past half the button and it stays open; past 55 % of the row it acts at once, and `ListMotion` folds the row from
where the finger left it. A refused action brings the row back.

**Actions.** `onAction`, from the button or the long swipe. Return its promise: the row waits where it was left, so a
slow answer never looks like a refusal.

**Accessibility.** The swipe is never the only way: the row's menu has the same action under the same words. The
button is on the page only while the row is swiped, so nobody tabs past it. A mouse and a pen never swipe, and
the page still scrolls under a vertical finger and zooms under two (`touch-action: pan-y pinch-zoom`). Zoomed in,
a row does not swipe: the finger moves the page.

**Path.** `src/design-system/components/SwipeRow.tsx`. Stories: `Components/SwipeRow`.

**Web-transfer notes.** One action only. A long press still opens the row's menu.
