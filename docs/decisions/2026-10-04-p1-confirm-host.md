# The confirm host asks with the action's own words when it has them

- Date: 2026-10-04 (P1, contract from S10's 2026-10-04-s10-confirm-copy)
- Context: The runner calls `RunnerDeps.confirm({ def, input, source })` for `confirm: "dialog"`
  actions. S10 needs specific copy (who is removed, what is lost); ActionDef has no field for it yet.
- Decision: The host duck-types an optional `confirmCopy(input, screen)` on the def and renders its
  `{ title, description, confirmLabel, tone }` with P0.2's ConfirmDialog. Without one it asks
  "<title>?", "This can't be undone." for destructive writes or "Check before going ahead.", with
  the action's title as the button. One question at a time: a newer one answers the older "no".
  Copy that throws, a dismissed dialog, or no host at all is "no".
- Consequence: When the Lead lifts `confirmCopy` into ActionDef, only the cast in
  `src/shell/hosts.tsx › confirmCopyFor` goes away.
