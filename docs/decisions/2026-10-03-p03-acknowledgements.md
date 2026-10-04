# When an action is acknowledged

- Date: 2026-10-04 (P0.3)
- Context: Plan 1.8 and the native chat-ack ruling: success only on the server's answer, Undo bound
  to `undo_run`, acks stand down while Chat is mounted, never navigate.
- Decision: `acknowledgement()` (pure) decides. `confirm: "none"` writes (a check-off) show nothing
  on success: the row is the acknowledgement. `confirm: "undo"` shows the summary with Undo bound to
  `undo_run { runId }`. A run Chat shows (`shownIn: "chat"`: a card's Use, a receipt group's Undo)
  stands down its success while Chat is mounted, because the thread says it; every other success
  is acknowledged with Chat open or not (whole-app review, 2026-10-04), and failures always show,
  because a failed tap must never be silent. A cancelled run shows nothing. A write that will be
  acknowledged and takes longer than 400 ms shows "Saving…" first, replaced by operation id. A
  consequential or destructive write must confirm with `undo` or `dialog` (catalog test).
  `undo_run` itself is `confirm: "undo"`: its answer names an inverse run, so Undo can be undone.
- Consequence: P1's AckHost renders `Ack` by `operationId` (limit 1) and runs `ack.undo` through the
  runner as source `pointer`.
