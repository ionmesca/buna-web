# Every destructive confirm carries the trash glyph

- Date: 2026-10-04 (P0.2)
- Context: Native `ActionDrawer` confirms show a trailing glyph on the destructive row (trash for
  "Remove from library"), but not on every destructive confirm ("Leave household" has none).
- Decision: The web `ConfirmDialog` derives the glyph from `tone="destructive"`, keeping the props at
  eight. The ✕ is always in the header and takes first focus, as native never drops it; `dismiss="close"`
  only removes the Cancel row.
- Consequence: "Leave household" on the web shows a trash glyph native does not. If that matters, add a
  `confirmIcon` prop when the Settings package builds that confirm.
