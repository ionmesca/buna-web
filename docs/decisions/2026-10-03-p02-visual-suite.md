# The design-system visual suite has its own Playwright config

- Date: 2026-10-03 (P0.2)
- Context: The root `playwright.config.ts` serves the app on 5173 for journeys against a local backend.
  Visual baselines need Storybook, built fresh so a shot always shows the code under test.
- Decision: `e2e/visual/playwright.config.ts` builds Storybook, serves `storybook-static` on 127.0.0.1:6107,
  and snapshots every story tagged `visual` at 390 and 1280 wide, light and dark, with reduced motion and
  frozen animations, in Chromium. Specs are `*.visual.ts`, so the root config never collects them.
  Baselines live in `e2e/visual/__screenshots__/<platform>/`. Run with `bun run test:visual`.
- Consequence: `bunx playwright test e2e/visual` with the root config finds nothing; use `bun run test:visual`.
  Each component tags one overview story `visual`; other stories still run as axe tests. Baselines are
  macOS-recorded; a Linux CI lane would record its own platform folder.
