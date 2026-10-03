# How an action is written

- Date: 2026-10-04 (P0.3)
- Context: Plan 1.8 sketches `ActionDef` with `run` and `optimistic` fields, and also says handlers
  load lazily so the catalogue never pulls a room's code into the first chunk.
- Decision: An action is `defineAction({ name, title, description, phase, input, effect, risk,
  confirm, idempotent, agent?, untrusted?, available?, shortcut?, plusTile?, load })`. `load` returns
  a module whose default export is `{ run(ctx, input) }`. The optimistic update lives in the handler
  and is passed to `ctx.backend.mutation(ref, args, { optimisticUpdate })`, so it loads with the
  handler. Inputs sit in `<domain>/inputs.ts` so a handler can import its input type without a cycle
  through `actions.ts`. Handlers pass `ctx.operationId` where the backend takes an idempotency key
  or a run id (`toggle_shopping_item` sends it as `changeRunId`, so Undo works after a retry).
  `undo_run` is tiny and always needed, so its handler ships with the core.
- Consequence: Screen packages copy `src/domains/shopping/{inputs,actions}.ts` and
  `handlers/toggle-shopping-item.ts`. `ctx.navigate(to)` exists for navigation actions only.
