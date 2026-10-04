# Need: the shots runner times out on a domain with more than a few shots

- Date: 2026-10-04 (S4, for the Lead)
- Context: `e2e/shots.spec.ts` runs every shot of a domain inside one test, so the whole set
  shares Playwright's default 30 s. Shopping's 13 shots in four frames (52 images) take about 90 s;
  the first seeded run stopped after 22 images.
- Decision: `e2e/shots/shopping.shots.ts` raises its own test's timeout from its first setup
  (`test.setTimeout(240_000)`). The runner is not S4's to change.
- Consequence: The runner should own this: a timeout scaled by the number of images, or one test
  per shot. Then the line in Shopping's shots file can go.
