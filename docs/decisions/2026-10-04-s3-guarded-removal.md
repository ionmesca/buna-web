# Removing a meal's only dish is guarded by the meal as it was read

- Date: 2026-10-04 (S3, whole-app review fix)
- Context: `remove_slot` read that a dish was alone, then deleted the meal with
  `mealSlots:deleteSlot`, which takes no version: a dish another member added in between went
  too. The backend has no slot-scoped, version-checked delete. `clearCalendarRange` is atomic and
  takes `calendarPreconditions` (the slot's revision), but it clears by day and meal, and a dated
  reserve can share that address.
- Decision:
  - One dish of several: `replaceSlot` with the survivors at the version read (unchanged).
  - The only dish, alone at its address: `clearCalendarRange` of that address with the read's
    revision as the precondition. A refusal reads the meal again (it may now hold two dishes).
    The revision mirrors the backend's `calendarSlotRevision`
    (`src/backend/schemas/calendar-revision.ts`); the contract test proves they agree and that a
    stale one is refused.
  - A cooked meal is refused before any clear is sent (the clear skips a cooked meal and would
    take only a reserve filed beside it), and success requires the meal itself among the removed.
  - The only dish beside a dated reserve: refused ("Couldn't remove that meal here. Ask your agent
    to remove it."), since no removal there is both exact and guarded.
  - A dated reserve filed in the instant between the read and the clear goes with the meal. The
    acknowledgement names it and its Undo brings both back. It is not undone automatically:
    Undo can overwrite a meal written after the clear.
  - No dish named (the agent's "remove this meal"): `deleteSlot`, whatever the meal holds.
- Consequence: A backend `deleteSlot` that takes `expectedVersion` (or a slot-scoped clear) would
  close the reserve cases and let the web drop the revision mirror. Until then, a change to the
  backend's revision fields makes every only-dish removal refuse; the contract test catches it.
