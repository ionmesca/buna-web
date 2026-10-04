# How the Plan is tested and shot

- Date: 2026-10-04 (S3)
- Context: Storybook covers `src/design-system` only (ADR 0007), so domain stories would never
  run. The seeded lane signs in through S1's `/sign-in`, which had not landed when S3 handed back.
- Decision:
  - Plan UI is tested in `src/domains/plan/ui/plan.browser.test.tsx` (real Chromium, fake backend):
    the meal menu, filters, meal sheet and swap drawer open from what a person clicks, and a failed
    widening of the window keeps the rows, says so, and Retry reaches week three. That last journey
    is a browser test, not e2e: one calendar read cannot be made to fail on the local backend.
  - `e2e/plan.spec.ts` (add with Undo, keep, skip, swap, cook one dish then feedback, reach week
    three) ran on the fake build (`VITE_FAKE_BACKEND=1 VITE_E2E=1`, a Playwright config outside the
    repo, both projects). `e2e/seed/plan.ts` seeds the same Plan for the seeded lane.
  - `e2e/shots/plan.shots.ts` shoots every state. On the seeded lane, where writes persist, the three
    empty states remove meals through the action layer, the next shot undoes those runs, and the
    after-add shot is last; a run leaves one extra lunch tomorrow.
- Consequence: Once S1 is on release, run `bun run test:e2e -- e2e/plan.spec.ts` and
  `bun run shots -- plan` on the seeded lane. The seed writes dates in UTC and the app reads the
  local day, so run them away from midnight.
