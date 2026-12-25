# Cook keeps your place, and the editor keeps your edits

- Date: 2026-12-25
- Context: Cook brought the current card back to its top whenever the timers changed, a call ended or the phone
  turned, also when the person had read on in a long step. A last step taller than the screen ended behind the
  timers and "I cooked it". The recipe editor dropped an ingredient that had an amount but no name, and offered to
  discard a save that was already on its way.
- Decision:
  1. A card at its rest settles again when the room changes. One read on by hand stays where it is, also when a
     phone is turned on its side and back (`place` in `useWheel.ts`).
  2. The last step scrolls until its end stands clear of the timers and the finish button.
  3. When the pressed button goes with the press, focus goes to the steps, so the keys go on working.
  4. "Next" and the finish are one button. Presses within 500 ms of each other are one gesture, so a double tap or
     a held Enter never finishes the cook.
  5. Between dishes Cook claims only Esc; every other key is the focused button's own.
  6. An ingredient with an amount or a note but no name counts as an edit. Its row is marked like a line in doubt,
     and Save goes to it instead of saving. Native drops such a row without a word.
  7. While a save is on its way, Cancel, Esc and Back do nothing: it can't be taken back.
     With the connection down the save only waits, so they ask about the edits as before.
- Consequence: Only an ingredient row with nothing in it is left out of a save.
