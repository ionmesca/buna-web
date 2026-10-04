# Shopping's screens are proven by browser tests on the fake backend, not stories

- Date: 2026-10-04 (S4)
- Context: Stories (ADR 0007) cover design-system pieces. Shopping's screens need the runner, the
  live fake backend and the acknowledgement host to show their real behaviour (optimistic check,
  Undo, drawers that run actions).
- Decision: `src/domains/shopping/ui/shopping.browser.test.tsx` mounts the real screens in
  Chromium on `createFakeBackend` with the runner and a per-test toast manager, and drives them
  the way a person does. The one shared piece S4 added, the ContextMenu primitive, got its own
  story and visual baselines. Every menu, drawer and sheet trigger has a test that opens it by
  click or right-click.
- Consequence: No Storybook entries for Shopping screens; review shots come from
  `e2e/shots/shopping.shots.ts` on the seeded lane.
