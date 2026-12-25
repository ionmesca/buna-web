# Kept screens: Plan, Library and Shopping stay drawn once visited

- Date: 2026-12-25 (Speed)
- Context: every tab switch drew the screen again from nothing, and its live reads had gone with it, so
  going back to Library waited for the backend again. On the phone profile (4x slower CPU, 40 ms
  network) Plan to Library a second time took about 230 ms from the tap, and Back from a recipe to
  Library about 210 ms. The iPhone app keeps its tabs alive.
- Decision: the three tab screens are kept once visited (`src/shell/kept.tsx`). Their routes hand their
  search to a host in the root, which draws each kept screen in React's `<Activity>`: visible while its
  route is matched, hidden otherwise. Hidden keeps state (an open filter, a half-typed search, how many
  cards were loaded) and pauses effects. Where the page is scrolled still follows the router: the top
  after a tab tap, the place left after Back. A kept screen is drawn again only when its search changes.
- Decision: a hidden kept screen's live reads stay connected for 10 minutes (`HoldReads`, a hold on
  `observeQuery` and `observePages`), so a return within that finds them current and draws nothing
  twice. After that they let go, and a return asks again as before.
- Decision: a kept screen belongs to the account that drew it. Signing out drops every hidden one;
  another account starts with fresh screens.
- Consequence: going back to a kept screen is about 1.5x to 2x faster on the phone profile (Plan to
  Library again ~145 ms, Back to Library ~90 to 120 ms). Plan, which draws quickly, gains little. What is
  left is the router's own work and laying the screen out again; 10x would need hidden screens that keep
  their layout and effects running, which costs every hidden screen's work all the time.
- Consequence: switching feels different: a room comes back as it was left (its filter, its search, a
  sheet left open), not reset. Other routes (a recipe, Cook, Settings) are drawn fresh as before.
