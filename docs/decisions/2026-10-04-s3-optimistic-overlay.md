# Plan's optimistic overlay is Convex's optimistic layer plus a per-meal queue

- Date: 2026-10-04 (S3)
- Context: Native ratified eight overlay rules (2026-07-04 optimistic-overlay contract): the server
  snapshot is authoritative with an overlay on top; an entry is released only when the server
  matches; rows reconcile one by one; a toggle reverts only if its pending value is still in place;
  plan writes are serialized per meal with in-flight overlays protected; Shopping removals release
  when the row stops coming back; Clear reads server truth; local adds are ordinary rows. The web
  writes through Convex, whose optimistic updates are layers replayed over each server snapshot.
- Decision: Rules 1 to 4 come from Convex itself. A layer is dropped only once the server snapshot
  includes its mutation (rule 2), it patches single rows of every calendar query it touches
  (`handlers/calendar-patch.ts`, rule 3), and a failed write drops only its own layer while later
  pending layers are replayed over server truth (rule 4). Rule 5 is `handlers/slot-queue.ts`: every
  write to one meal (status, feedback, swap, add, remove) waits for the one before, and a failure
  never blocks the next. Rule 8: adding a meal is not optimistic; the row appears when the server
  returns it, and that arrival is what glows. Rules 6 and 7 are Shopping's. The patch itself is pure
  (`optimistic.ts`, mirroring the backend's `resolveNextSlotStatus`) and unit tested.
- Consequence: A refused write reverts on screen and the runner reports it with the action
  layer's copy. A many-meal decision is one `batchSetSlotStatus` call, which the backend applies or
  refuses as a whole, so it also reverts as a whole, not per meal.
