# What a run reports, and when it retries

- Date: 2026-10-04 (P0.3)
- Context: ADR 0005 and plan 1.8: aborted before dispatch is `not_sent`, a lost answer is
  `unknown`, never a false success; retry only idempotent writes.
- Decision: The runner gives each attempt a port that records whether a write left. Abort before
  that, or a handler that throws before sending, is `not_sent`. Abort after it, or a transport loss,
  is `unknown` with "We lost the answer, so this may not have saved. Check it before you try
  again." Only `idempotent: "key" | "natural"` actions retry, once, with the same operation id, and
  never after an abort. A retry can only turn `unknown` into a success: if it is refused (a version
  conflict, which may be our own first write), the result stays `unknown`. A handler that refuses
  before any write left (`reason_required` for an agent Undo) is `not_sent`. A dialog action with no dialog host, or a host that fails, is cancelled
  (`not_sent`), whatever the source. The plan's "re-read and tell the person" after an unknown
  outcome is left to the screen's live query (the row shows the truth) plus that copy; no separate
  verify step.
- Consequence: The idempotency hint must be honest: `set_slot_status` is `none` because its MCP
  tool says `idempotentHint: false`, even though setting a status twice is harmless.
