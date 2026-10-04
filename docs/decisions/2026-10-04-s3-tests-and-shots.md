# How the Plan is tested and shot

- Date: 2026-10-04 (S3)
- Context: Storybook covers `src/design-system` only (ADR 0007), so domain stories would never
  run. The seeded lane needed S1's `/sign-in`, which landed during S3 (d9a7961).
- Decision:
  - Plan UI is tested in `src/domains/plan/ui/plan.browser.test.tsx` (real Chromium, fake backend):
    the meal menu, filters, meal sheet and swap drawer open from what a person clicks, and a failed
    widening of the window keeps the rows, says so, and Retry reaches week three. That last journey
    is a browser test, not e2e: one calendar read cannot be made to fail on the local backend.
  - `e2e/plan.spec.ts` (add with Undo, keep, skip, swap, cook one dish then feedback, reach week
    three) passes on the seeded lane on both devices (`bun run test:e2e e2e/plan.spec.ts`), and on
    the fake build. `e2e/seed/plan.ts` seeds the same Plan as the fake lane's fixture. Each journey
    ends with its toast's Undo, so both devices share one seeded Plan.
  - `e2e/shots/plan.shots.ts` shoots every state. On the seeded lane, where writes persist, the three
    empty states remove meals through the action layer, the next shot undoes those runs, and the
    after-add shot is last; a run leaves one extra lunch tomorrow. The 86 frames take about three
    minutes, so the first setup raises the test's timeout, as Shopping does (S4's shots-timeout
    note asks the runner to own this).
- Consequence: `bun run shots plan` on the seeded lane. The seed writes dates in UTC and the app
  reads the local day, so run the spec and the shots away from midnight.
