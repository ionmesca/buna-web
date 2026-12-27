# The page being left stays until the next one can draw

- Date: 2026-12-27 (Speed)
- Context: opening Cook, Chat, Settings, a collection or Imports showed an empty page first, for 0.1 to
  0.6 s. The router cleared the old page at once, some pages' code was asked for only after the press,
  and Cook, Chat and Settings waited behind a second lazy door inside their route.
- Decision: once a page is up, the router keeps it until the next one can draw, and shows Splash instead
  only after a second (`keepPageUntilNext`, `src/router.tsx`). The first page of an open has nothing to
  stay on, so it still starts from Splash.
- Decision: the code of every page one press away is loaded while idle: the rooms and a recipe, then the
  others one at a time (`src/shell/next-pages.ts`), and a room's screen belongs to its route's chunk. A
  domain's `index.ts` re-exports a screen; it does not wrap it in `lazy()` again.
- Decision: the pictures a room opens with are `soon` (`Thumb`, `IngredientThumb`): fetched while the room
  waits hidden, where a lazy picture never is, and drawn with it. Only the first screenful, or the days the
  Plan opens with; the rest stay lazy. One that fails meanwhile is asked for again as the room shows.
- Decision: a read that both the old and the new page show goes from one to the other without stopping
  (`handOver`, `src/backend/hold.ts`), and is there from the new page's first render. Cook reads the recipe,
  the meal and the notes exactly as the recipe page does, so it starts from what is on screen. Only within that
  change of pages: nothing is kept for a later one, so a read never outlives the account it was for.
- Decision: the theme chosen on the device is set by `public/theme.js` before the first paint, for every
  address. Before, only an open with a picture (2026-12-26) had it, and others flashed the phone's theme.
- The page being left decides nothing any more: the session gate judges it too, so signing out takes it
  away at once, and a page writes its address or closes itself only while the app is still on it
  (`src/shell/still-here.ts`).
- Consequence: a page whose code is slow to come leaves the old one on screen, up to a second, with the
  press as the only sign.
- Tests: `src/router.browser.test.tsx`, `src/leaving.browser.test.tsx`, `src/backend/query.test.ts`,
  `src/shell/last-screen.browser.test.tsx`, `src/design-system/components/FadeImage.browser.test.tsx`.
