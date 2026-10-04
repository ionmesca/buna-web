# finish_cooking runs Plan's actions by name inside one run

- Date: 2026-10-04 (S7)
- Context: Plan 1.7 makes `finish_cooking` one action with two branches, and the Lead's brief says
  it calls S3's `set_slot_status` and `save_cook_feedback` by name through the runner. The
  `ActionContext` (P0.3, `src/actions/define.ts`) has no way to run another action, and calling
  `runner.run` twice from the screen would show two acknowledgements (set_slot_status is
  `confirm: "undo"`), while Done must show none.
- Decision: `src/domains/cook/handlers/nested.ts` finds the action in `planActions` by name, parses
  the input with that action's own strict schema, checks its `available`, loads its handler, and
  runs it with this run's context (same abort signal and tracked backend port, so "never sent" and
  "answer lost" stay honest) and an operation id derived from the outer one (`{op}:cook`,
  `{op}:feedback`), so a retry repeats the same ids. The outer action owns the one acknowledgement
  (none on success; Done shows its own failure line). A cook that already landed under an operation
  id is not sent again on that operation's retry.
- Consequence: For the Lead to lift: a `ctx.run(name, input, { part })` seam in `src/actions`
  would replace the helper. **S3 must pass `requestId: ctx.operationId` (and `changeRunId`) to
  `mealSlots:setSlotStatus` and `mealSlots:saveCookFeedback`**: the backend dedupes cook events by
  request id, so a retried cook whose first answer was lost then counts once. Cook's Plan-branch
  tests skip until Plan's actions are available, and were proven with a temporary stand-in that
  forwards the operation id (all four pass).
