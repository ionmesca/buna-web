# Shopping's layout on the web: one tab row in the body, a pantry rail on wide screens

- Date: 2026-10-04 (S4)
- Context: Native puts Groceries / Pantry in a capsule with the grouping glyph inside it and keeps
  "Clear N checked" beside it. The prototype's desktop header carries the tabs, Clear and the
  grouping menu, and sets "Already in your pantry" in a right rail. P1's `ScreenFrame` gives a
  domain a title and an actions slot, not a second header row.
- Decision: The tab row lives in the body on both frames: segmented Groceries / Pantry, then the
  grouping button ("Aisle ⌄" / "Recipe ⌄", named "Group by: By aisle"), then Clear at the end.
  Clear reads "Clear 3 checked" where it fits and "Clear 3" where it does not (a container query in
  rem, native's ViewThatFits). Share and the units glyph sit in the frame's actions. At a 780 px
  main column and wider, the pantry notice rides a sticky rail with a hairline against the list;
  narrower, it closes the list. Desktop rows use the compact list row height (44 px); phone rows
  keep native's 60. A pantry row's menu opens under its name.
- Consequence: The grouping glyph is outside the capsule, unlike native. If the shell later gives
  domains a header row, the tab row can move up without changing its parts.

# The empty list says "planned meals", not "the week's meals"

- Date: 2026-10-04 (S4)
- Context: Native's empty Groceries reads "The agent fills this from the week's meals." The web's
  rule 10 makes the plan a rolling horizon and never weeks as a unit.
- Decision: The web reads "The agent fills this from your planned meals."
- Consequence: A copy difference from native, in native's favour to adopt.
