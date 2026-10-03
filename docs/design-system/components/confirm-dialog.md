# ConfirmDialog

**Purpose.** The one confirm step before an action with consequence. It mirrors native's ActionDrawer
confirm: a question, one line about what happens, then a warm card of rows. Reversible actions skip it and
use a toast with Undo instead (undo beats confirm).

**Props/data.** `title` (a question, no terminal period), `description` (one line), `confirmLabel` (the
verb), `tone: "destructive" | "affirmative"` (default destructive), `onConfirm`, `open`,
`onOpenChange`, `dismiss: "cancel" | "close"` (default cancel).

**States.**
- Destructive with Cancel: the confirm row in `error-ink`, Cancel in ordinary ink (native "Remove
  recipe?").
- Affirmative: the confirm row in ordinary ink, as native ships it ("Make owner"). Rows are large
  surfaces, so the green solid (register 1) does not apply. The page's one green stays with the page's
  committing act.
- One button with ✕ (`dismiss="close"`): no Cancel row, and the card-circle ✕ sits in the corner (native
  delete-account drawer).
- On the phone the sheet rests on the bottom edge; on desktop it is centred.

**Actions.** The confirm row closes the dialog and calls `onConfirm`. Cancel, ✕ and Esc close it without
confirming. Outside clicks do nothing, because it is an alert dialog.

**Accessibility.** `role="alertdialog"`, named by the title and described by the description. In a
destructive confirm, Cancel takes first focus, so Enter never deletes; with `dismiss="close"` the ✕ takes
it. Focus returns to whatever opened it. Rows are 44 px or taller, and the focus ring is drawn inside
the card. Esc cancels.

**Path.** `src/design-system/components/ConfirmDialog.tsx`, on `primitives/alert-dialog.tsx`. Stories:
`Components/ConfirmDialog`.

**Web-transfer notes.** Native presents this as a bottom drawer. The web keeps the same anatomy and the
bottom placement on the phone, and centres it on desktop. Native's title is `title3` (20 pt). The web has
no 20 px role, so the title is `row-title` set semibold.
