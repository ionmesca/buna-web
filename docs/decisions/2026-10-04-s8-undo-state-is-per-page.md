# Chat remembers which runs it undid, per page

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: `agent/chat:listMessages` returns `appliedActions` without marking runs that were
  undone since. Native keeps the same knowledge in memory.
- Decision: The chat store records a run as undone when `undo_run` succeeds or answers
  `nothing_to_undo` (already reversed here, on another device, or by Buna). A group that is
  undone shows "Undone" in place of its Undo. A backend `undone: true` on a change also counts.
- Consequence: After a reload, an undone run shows Undo again. Pressing it gets `nothing_to_undo`
  and settles on "Undone" with no change. The fix belongs on the backend: an `undone` flag on
  listMessages rows. That is a contract change, so it waits for the backend and is not forked here.
