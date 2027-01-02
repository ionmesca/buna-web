# A sheet keeps its shape while it is up, and Cook opens on what is already loaded

- Date: 2026-12-28
- Context: Tried in Safari on a simulated iPhone 17. Turned on its side, a phone is as wide as the desktop frame, so
  an open bottom sheet was swapped for the desktop dialog: a half-written note was gone, and the keyboard with it.
  Cook opened from the Plan or from its pill was empty first, then a skeleton, then its steps faded in, because its
  recipe and its dinner were only asked for then. From a recipe page both were already there.
- Decision:
  1. A sheet takes its shape from the frame as it opens (ADR 0014) and keeps it until it has left, in both
     directions. The next one takes the shape that fits by then.
  2. Beside a Cook button in the Plan, and while a cook waits on its pill, that one recipe is read ahead. The
     dinner's other dishes are not: that read covers half a year, so Cook opens on what the Plan last showed of the
     meal and follows its own read once it is there.
- Consequence: A wide window made narrow keeps an open dialog as a dialog; it fits down to a phone's width.
