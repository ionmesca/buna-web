# Shared interface stubs: real signatures, placeholder bodies, test.fails

- Date: 2026-10-04 (P0.3)
- Context: Plan 3.0: P0.3 writes typed stubs with failing tests so every owner fills a known shape,
  while `bun run check` must stay green.
- Decision: Stubs export the final signatures from each domain's `index.ts`. Hooks return
  `{ status: "loading" }` or an inert value so consumers render; pure functions throw or return an
  empty value. Each domain's `interface.test.ts` states the expected behaviour as `test.fails`;
  the owner implements it and drops `.fails` (Vitest then fails if the test still fails, or if a
  `.fails` test starts passing). Plan's `set_slot_status` and `save_cook_feedback` are in the
  catalogue with `available: () => false` so the MCP parity test already covers them.
- Consequence: Owners: household S10, measure S6, plan S3, recipe menu S6, library imports S5,
  chat draft S8, voice status S9, shell slots P1 (`src/shell/slots.ts`).
