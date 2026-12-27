# Kept screens: Plan, Library and Shopping stay drawn once visited

- Date: 2026-12-25 (Speed)
- Context: every tab switch drew the screen again from nothing, and its live reads had gone with it, so
  going back to Library waited for the backend again. On the phone profile (4x slower CPU, 40 ms
  network) Plan to Library a second time took about 230 ms from the tap, and Back from a recipe to
  Library about 210 ms. The iPhone app keeps its tabs alive.
- Decision: the three tab screens are kept once visited (`src/shell/kept.tsx`). Their routes hand their
  search to a host in the shell, which draws each kept screen in React's `<Activity>`: visible while its
  route is matched, hidden otherwise. The host sits above the frame, so a trip through Cook or a change
  between the phone and desktop frames keeps them; the frame shows them beside the router's outlet. Hidden keeps state (an open filter, a half-typed search, how many
  cards were loaded) and pauses effects. Where the page is scrolled still follows the router: the top
  after a tab tap, the place left after Back. A kept screen is drawn again only when its search changes.
- Decision: a hidden kept screen's live reads stay connected for 10 minutes (`timedHold` through
  `HoldReads`, on `observeQuery` and `observePages`), so a return within that finds them current and
  draws nothing twice. After that they let go, and a return asks again: a remembered read
  shows what it last showed until the answer comes. Reads a showing
  screen lets go of (a new search, a closed sheet) stop at once, as before.
- Decision: a kept screen belongs to the account that drew it. Signing out unmounts the shell's pages
  (the session gate), which drops every kept screen and lets go of its held reads; another account
  starts with fresh screens. A kept screen that fails shows the app's error page, as before.
- Consequence: going back to a kept screen is about 1.5x to 2x faster on the phone profile (Plan to
  Library again ~145 ms, Back to Library ~90 to 120 ms). Plan, which draws quickly, gains little. What is
  left is the router's own work and laying the screen out again; 10x would need hidden screens that keep
  their layout and effects running, which costs every hidden screen's work all the time.
- Consequence: switching feels different: a room comes back as it was left (its filter, its search,
  where it was scrolled), not reset. A menu or sheet left open goes with the room, and a count's roll or
  any other finished animation does not play again on return. A Library left with a review or a sheet
  open is not kept, so what was discarded never comes back. Other routes (a recipe, Cook, Settings) are
  drawn fresh as before.
- Added 26 Dec 2026: the other two rooms are drawn ahead (`src/shell/kept-ahead.ts`). Once a room is
  shown, their code is here and the page is idle, the host draws each one hidden, one per idle moment,
  as a visit with a plain address would. A room's first visit is then as quick as a return. Drawn ahead,
  a room shows what the device remembers and asks the backend for nothing: its effects, and so its live
  reads, start when it is first shown.
