# One motion for every list

- Date: 2026-12-24 (ticket #54)
- Context: On the iPhone every change to a list plays in one 0.3 s spring. Here a removed grocery, a skipped
  meal or an archived recipe vanished and the rest jumped; focus fell to the top of the page.
- Decision:
  - `ListMotion` wraps a whole list and plays the difference between two orders. It measures the rows around one
    React commit and animates transform, clip and opacity only. No library, and nothing per row at rest.
  - The rows change at once for the keyboard and a screen reader. What folds away is a picture of the row that
    left, hidden from both. Focus goes to the row that took its place.
  - The motion runs when the order changes, not when a row mounts. A first paint, a new search, another view and
    a further page appear at once (`scope`).
  - A checked grocery stays where it is, as on the iPhone: the check, the strike and the dim are its feedback, and
    only Clear removes it. There is no checked section to move to.
  - Phone rows in Shopping also swipe left to Remove. The iPhone has this gesture in its recipe editor and import
    review, not yet on its grocery rows; the row's menu keeps the same action for everyone.
  - What Buna changed in a chat turn lights for 2.2 s in Shopping, Pantry and Plan, for 8 s after the change, once.
    Changes made in a voice call carry no row ids, so they do not light.
  - A closed `AdaptiveMenu` is only its control. The menu mounts on first use.
- Consequence: a new list wraps itself in `ListMotion` and never animates a row by hand. A menu or a question that
  belongs to a row and can remove it sits in `Outlive`, or it is cut off when the row goes.
