# Session actions are form submits: benign, no dialog, never offered to agents

- Date: 2026-10-04 (S1)
- Context: The catalogue asks a consequential write to confirm with Undo or a dialog. Claiming the
  install, joining a household and signing in are each the person's own form submit.
- Decision: `claim_owner`, `sign_in`, `sign_out`, `join_household`, `accept_invite` and
  `start_fresh_household` are `benign-write`, `confirm: "none"`, `agent: false`, phase `ui`. The
  submit is the confirmation; no browser agent ever sees them. Claim and join send one attempt id per
  form (kept across retries), so they are `idempotent: "key"`; a resubmit after a join landed answers
  `invite_used` on the backend, never a second account. Sign-out signs out at once, like native.
- Consequence: A form shows its refusal beside the field it names (`claimRefusal`, `inviteRefusal`
  in `rules.ts`). The ack host also shows every failed run as a toast, so the same words can appear
  twice. For the Lead/P0.3: an `ack: "inline"` field on `ActionDef` that `acknowledgement()` honours
  for failures would let forms own their errors.
