# A tapped receipt hands its room a strip

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: Native opens a receipt's room and pins a ReceiptStrip there (the change's one line and
  an in-place Undo). The rooms (Plan, S3; Shopping, S4) are not S8's, and the shell's store is
  P1's, so S8 cannot draw the strip in them.
- Decision: Tapping a receipt that opens Plan or Shopping hands `{id, summary, runId, room}` to a
  tiny store in `src/domains/chat/receipt-strip.ts`, which loads with Chat, Plan or Shopping,
  never up front (the first-load budget, `2026-10-04-int-bundle.md`). The rooms
  call `useReceiptStrip("plan" | "shopping")` from `@/domains/chat` and draw
  `{strip ? <ReceiptStrip key={strip.id} {...strip} /> : null}` as the first row of their list.
  The summary is native's `chipSummary` word for word ("Fri dinner · Lentil curry", "Added
  Lemon"). Undo runs `undo_run`; the strip clears on ✕, a good Undo, a newer receipt, or when the
  room unmounts. Receipts still navigate only on a tap.
- Consequence: S3 and S4 (or INT) add the one line to their rooms; until then the tap navigates
  and highlights (`/plan?meal=`) without a strip. Native also clears the strip when it scrolls
  away; the web keeps it until one of the above. The Lead may lift the store into the shell.
