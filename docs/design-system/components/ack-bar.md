# AckBar

**Purpose.** The acknowledgement bar: one line saying a change just happened, plus one trailing accessory.
Native `AcknowledgementBar` (face of `Toast`, `AgentUndoBar`, `ReceiptStrip`).

**Props/data.** `message`, `action?: { label, onAction, working? }`, `onDismiss?` (the ✕), `placement:
"floating" | "anchored"`, plus `<div>` props (`aria-label`, `data-ending-style`, …).

**States.** Message only · + action ("Undo", ordinary ink, never green) · + working (a quiet spinner in the
action's slot, still under reduced motion) · any of these + ✕. Floating: glass capsule (`material-chrome`,
solid card under reduced transparency), `shadow-bar` + hairline + top light, 48 px tall. Anchored: flat
`card` row at `rounded-row`, 40 px, hairline, no shadow.

**Motion.** Floating enter: opacity + `translateY(--rise-md)` on `--dur-snappy-morph` / `ease-snappy`
(`@starting-style`). Exit when the bar or an ancestor has `data-ending-style` (Base UI Toast): opacity +
`--rise-sm`, 200 ms ease-out. Transitions, so a newer toast retargets.

**Actions.** The action and ✕ callbacks; the bar adds none. Timers, queues and undo calls stay with the host.

**Accessibility.** Floating is `role="status"`; anchored is a named `group`. Undo and Dismiss are separate,
named buttons with 44 px targets.

**Path.** `src/design-system/components/AckBar.tsx`.

**Web-transfer notes.** One component, two placements; elevation follows placement, not importance.
