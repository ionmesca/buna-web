# ConfirmDialog

**Purpose.** The one confirm step before an action with consequence. It mirrors native's ActionDrawer
confirm (`ActionDrawer.swift`): a header with the question on the left and the ✕ on the right, one line
about what happens, then a warm card of rows. Reversible actions skip it and
use a toast with Undo instead (undo beats confirm).

**Props/data.** `title` (a question, no terminal period), `description` (one line), `confirmLabel` (the
verb), `tone: "destructive" | "affirmative"` (default destructive), `onConfirm`, `open`,
`onOpenChange`, `dismiss: "cancel" | "close"` (default cancel).

**States.**
- Every variant: title in `row-title`, message in `subtitle` and `label-secondary` (compact roles on
  desktop), and the card-circle ✕ in the header.
- Destructive with Cancel: the confirm row in `error-ink` with a trailing `delete` (trash) glyph,
  Cancel in ordinary ink (native "Remove recipe?").
- Affirmative: the confirm row in ordinary ink, as native ships it ("Make owner"). Rows are large
  surfaces, so the green solid (register 1) does not apply. The page's one green stays with the page's
  committing act.
- One button (`dismiss="close"`): no Cancel row; the ✕ and Esc are the way out (native delete-account
  drawer).
- On the phone the sheet rests on the bottom edge; on desktop it is centred.

**Actions.** The confirm row closes the dialog and calls `onConfirm`. Cancel, ✕ and Esc close it without
confirming. Outside clicks do nothing, because it is an alert dialog.

**Accessibility.** `role="alertdialog"`, named by the title and described by the description. The ✕
comes first and takes first focus, so Enter never confirms by accident. Focus returns to whatever opened
it. Rows are 44 px or taller, and the focus ring is drawn inset,
following the card's rounded corners. Esc cancels.

**Path.** `src/design-system/components/ConfirmDialog.tsx`, on `primitives/alert-dialog.tsx`. Stories:
`Components/ConfirmDialog`.

**Web-transfer notes.** Native presents this as a bottom drawer. The web keeps the same anatomy and the
bottom placement on the phone, and centres it on desktop. Title `rowTitle`, message `subtitle`, margins
`lg`, as in `ActionDrawer.swift`.
