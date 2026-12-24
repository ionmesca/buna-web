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
- Known findings: four stories switch off the axe rules named here (`knownFindings`) until their polish.
  Cook (desktop and phone): the steps around the current one are dimmed to 45%, under the contrast
  minimum, and the step wheel cannot take keyboard focus. Settings (phone): group labels are `h3`
  straight after the page's `h1`. Onboarding's first plan: a card left out is dimmed to 60%, under the
  contrast minimum. Remove the exception with the fix.
