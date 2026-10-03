# Three Vitest projects: unit, browser, storybook

- Date: 2026-10-03 (P0.1)
- Context: The plan asks for Vitest unit and browser tests and stories run as tests.
- Decision: `vitest.config.ts` defines `unit` (Node, no DOM: pure rules and scripts), `browser`
  (`*.browser.test.tsx` in real Chromium through Playwright, rendered with `vitest-browser-react`) and
  `storybook` (every story as a test, with axe set to fail). There is no simulated DOM (jsdom or
  happy-dom): code that needs a DOM is tested in a real browser.
- Consequence: A component or hook test is a `.browser.test.tsx` file. `bun run check` runs `unit` only,
  to stay fast; `check:ds` runs the stories. Storybook's init added the Chromatic addon, a cloud service
  we do not use, which was removed.
