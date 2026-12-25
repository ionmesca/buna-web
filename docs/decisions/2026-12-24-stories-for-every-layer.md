# Stories for every layer, on one demo household

- Date: 2026-12-24 (Polish)
- Context: judging a screen needed the private backend. The demo household's recipes had no ingredients
  or steps, and Storybook held only the design system and the session pages, so no shell or domain
  part could be looked at, or checked with axe, by itself.
- Decision: one richer demo household (`fixtures/household/demo/`) serves both the app with
  `VITE_FAKE_BACKEND=1` and Storybook. It lies on top of the seeds the tests use, which stay as they are.
  `?demo=` picks a scene (`imports`, `empty`, `errors`, `slow`, `offline`), kept for the tab.
- Decision: Storybook collects three layers. Shared UI as before; the shell and every whole screen
  (`src/shell/*.stories.tsx`); and one file per domain for its parts
  (`src/domains/<d>/ui/<d>.stories.tsx`). Stories mount the app's own providers, runner and router
  through `DemoApp` (a page) and `DemoParts` (a part), so a story cannot drift from the app.
- A design-system component must have a story. A shell or domain part need not (many are only a piece of a
  screen that has one), but `check-stories` refuses a story file Storybook finds nothing in.
- The photos are app artwork, not open source: `fixtures/household/demo/photos/NOTICE.md`. Nothing in
  `fixtures/` ships: `check-dist` refuses it.
- No story switches an axe rule off. Four did at first (Cook on both sizes, Settings on a phone,
  Onboarding's first plan); each exemption went with its fix.
