# Plan writes carry the operation id; they stay non-idempotent in the catalog for now

- Date: 2026-10-04 (S3)
- Context: S7's finish-cooking flow runs `set_slot_status` (cook) then `save_cook_feedback` by
  name, and asked that a retried cook count once. The backend dedupes cook and feedback events on
  `requestId` (`cookLogs.recordCookEventTx`, occurrence key `slot:…:req:<id>`), so the recipe's
  counters move once per request id. The MCP tools for both say `idempotentHint: false`, and
  `src/app/catalog.test.ts` requires an MCP-named action that is not `idempotent: "none"` to have
  a true hint.
- Decision: Every plan write passes `ctx.operationId` as both `changeRunId` (Undo) and `requestId`
  (dedupe). The two actions stay `idempotent: "none"`, so the runner does not retry them after a
  lost answer. Feedback lands after the cook because writes to one meal are queued
  (`handlers/slot-queue.ts`); the MCP input has no calendar revision to pin that order, so S7 must
  await the cook's result before showing feedback as saved.
- Consequence: A replayed cook would be counted once by the backend, but nothing replays it yet.
  To let the runner retry: relax the catalog rule for actions whose handler passes the operation id
  as `requestId`, then mark these two `idempotent: "key"`. That is a Lead call, not S3's.
