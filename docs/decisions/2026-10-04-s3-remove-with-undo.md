# Removing a meal is undone, not confirmed

- Date: 2026-10-04 (S3)
- Context: Native asks before removing a meal. On the web every reversible write is confirmed by
  an Undo acknowledgement (ADR 0005), and `undo_run` restores a deleted meal from the run's change
  rows. A cooked meal or dish cannot be removed at all (the backend refuses it).
- Decision: `remove_slot` is a consequential write with `confirm: "undo"` and no dialog, for every
  source. Removing one dish of several rewrites the meal with the others (`replaceSlot`, echoing
  each dish by id) and is undone the same way. `date` is optional: the Read page knows only the
  meal and the dish, so without a day the handler finds the meal in a read from two weeks back to
  the end of the horizon (there is no by-id read).
- Consequence: One click removes, and the toast's Undo brings it back. The words match native
  ("Remove from plan", "Remove this dish").
