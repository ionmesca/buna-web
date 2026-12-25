# Cook's timer chips: native's colours, the prototype's names, and a phone dock that fits

- Date: 2026-10-04 (INT wiring)
- Context: S8's report read the running chips as wrong: blue, and named ("First side 1:14")
  where native DESIGN.md (CookView) says "Step N · M:SS". On a phone two running timers ran off
  the dock, which scrolled sideways.
- Decision:
  1. Colours stay. Native `CookTimerDock.runningChip` paints a running timer `appAttentionSurface`
     with `appAttentionInk` ("Running is a complete blue state") and a finished one
     `appSuccessSurface` / `appSuccessInk`; the web's `attention-*` and `success-*` tokens are
     those colours. The current step's chip is the card with an affirmative Start, as native.
  2. (Replaced 2026-12-24: `2026-12-24-cook-steady.md`.) Names stay. Owner ruling 1 makes Cook follow recipe-proto v1, whose dock deliberately names
     a running timer ("brief 6.4, revised": two timers on one step, "Rice" and "Curry sauce",
     read apart); "Step N" stays in its options and in its accessible name. Native's "Step N"
     face is a one-line change in `TimerDock.tsx` if the owner prefers it.
  3. On a phone, a dock of two or more chips takes native's compact chip (44 px, 15 pt words,
     12 px sides, the desktop's size), so two timers sit side by side, and the dock wraps rather
     than scrolling sideways, so a third timer is never off screen. A chip alone keeps the
     prototype's roomy 48 px chip.
- Consequence: A third running timer on a phone adds a row above Next; Cook's wheel re-measures
  the bottom stack, so the current step still clears it.
