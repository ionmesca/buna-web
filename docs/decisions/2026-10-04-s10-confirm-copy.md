# Settings confirms carry their own copy; "announce" writes use confirm undo without a run id

- Date: 2026-10-04 (S10)
- Context: The runner asks the shell's confirm host before a `confirm: "dialog"` action, passing
  `{ def, input, source }`. Native confirms name the person and the household ("Make Chris an
  owner?", "Leave Ana's Kitchen?"), but `ActionDef` has no field for dialog copy, and the input
  carries ids, not names. Separately, the action layer acknowledges success only for `undo` and
  `dialog` actions, while native announces some one-tap writes with a toast and no Undo ("You
  joined Lindqvist Table", "Token created", "Invite link copied").
- Decision: (1) Settings dialog actions carry a `confirmCopy(input, screen)` function, attached by
  `withConfirmCopy` in `src/domains/settings/actions/confirm-copy.ts`. It returns `{ title,
  description, confirmLabel, tone }` in native copy and reads names from what the Settings screen
  publishes into screen context under the key `settings` (ids next to names), so the input stays
  ids only. A host that ignores the field still shows a generic dialog, so nothing breaks.
  (2) One-tap writes that native announces (`invite_member`, `accept_invite_offer`, `create_token`) use
  `confirm: "undo"`; their backend answers carry no run id, so the acknowledgement is the summary
  line with no Undo button.
- Consequence: For the Lead/P1: the confirm host should render `ConfirmDialog` from
  `(request.def as { confirmCopy? }).confirmCopy?.(request.input, screenContext)` when present.
  Lift `confirmCopy` into `ActionDef` (and maybe an `acknowledge: "announce"` mode) when convenient;
  the Settings actions then drop the helper.
