# Astra review of P0.3: what changed and what was declined

- Date: 2026-10-04 (P0.3)
- Context: gpt-6-astra reviewed `3d11f0e...fd483c5` (3 P1, 6 P2, 1 P3, no P0;
  `reviews/p03-astra.txt` in the build scratchpad).
- Decision: Fixed all ten. P1: a refused retry stays `unknown`; one session subscription shared by
  every listener; chat failures after admission are `unknown`. P2: Retry restarts every watcher of
  the same query; paging restarts pages after a moved boundary; the fake Undo records its inverse
  run; the units lens is `original | metric | us`; the import stub follows the backend's states and
  fields; a browser agent's Undo needs a reason. P3: tool results clip long failures and
  summaries. Nothing was declined.
- Consequence: The contract tests on the local backend remain unrun tonight (see
  2026-10-03-p03-fake-backend-limits.md); the Lead runs `bun run test:contract` in INT.

## Re-review

- Date: 2026-10-04 (P0.3)
- Context: gpt-6-astra re-reviewed the fixes (`fd483c5..cb6ab68`, before the rebase onto
  `307ea0d`): 7 fixed, 3 partly fixed (one P1, one P2, one P3), and one new P2 from the paging fix
  (`reviews/p03-astra-rereview.txt`).
- Decision: Fixed all four, each with a test shown failing first. P1: any sign of work (a change,
  result, tool call, text or reasoning) marks a chat turn as ran, so an unreadable turn header
  followed by a change and an error is `unknown`, not `rejected`. P2: prewarming moved off the
  client seam into `prewarmQuery` in query.ts, which holds the query as one of its watchers, so
  Retry releases it too. P2 (new): while pages after a moved boundary reload, the rows that were on
  screen stay after the fresh ones, so the list never collapses. P3: tool results are clipped to
  their serialized size, so quotes and control characters cannot push them past 1,500. Nothing was
  declined.
- Consequence: A removed row can linger at the end of a paged list for one round trip while later
  pages reload. `BackendClient` no longer offers `prewarmQuery`; screens prewarm with `usePrewarm`.
