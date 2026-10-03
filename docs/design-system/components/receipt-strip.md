# ReceiptStrip

**Purpose.** The in-place change acknowledgement: the first row of the affected room's list after a receipt is
opened, with Undo and ✕. Native `ReceiptStrip`; the anchored placement of AckBar.

**Props/data.** `summary`, `onUndo?` (Undo shows only when the change is reversible), `undoing?`, `onDismiss`,
`className`.

**States.** With Undo · undoing (spinner) · no Undo. One line, truncates.

**Motion.** Enter: opacity + `translateY(calc(var(--rise-sm) * -1))` on `--dur-snappy-selection` / `ease-snappy`.
A newer receipt replaces it: the host keys it on the receipt id and it enters again.

**Actions.** Undo, ✕. It never navigates and has no click of its own.

**Accessibility.** A group named "Change: <summary>"; Undo and Dismiss are separate buttons.

**Path.** `src/design-system/components/ReceiptStrip.tsx`.

**Web-transfer notes.** Mount it in the document flow as the list's first row, never in sticky chrome, so it
scrolls away. It clears on Undo, ✕, a room switch or a newer receipt (host logic).
