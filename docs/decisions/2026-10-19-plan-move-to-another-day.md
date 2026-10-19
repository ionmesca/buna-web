# Moving a meal to another day

- Date: 2026-10-19 (Plan)
- Context: The household's Shopping list follows "add once, then hands off" (owner ruling, 19 Oct
  2026): confirming a meal adds its groceries once, and only the backend's move door
  (`mealSlots:moveCalendarSlots`) carries a meal's groceries to another day. On the web a person
  could move a meal only by removing it and adding it again, which counts as a new meal and asks
  for its groceries again. Native gets the same verb in parallel, with the same copy.
- Decision: Every meal that is not cooked offers "Move to another day", in the meal menu after
  "Swap this meal" and before "View recipe" and Remove, and in the resolve sheet (which carries
  every verb). The icon is the Plan's calendar glyph (Phosphor calendar-dots). It opens a sheet
  titled "Move <meal>": the add-meal when-bar led by "To" (the next seven days and the four meal
  types), preset to where the meal is now, and one green button. The button reads "Move" when the
  place is empty and "Swap with <first dish there>" when it holds a meal; it rests disabled on the
  meal's own place and on a cooked meal, where the sheet says "Cooked meals stay where they are."
  A meal of several dishes moves whole (the backend moves the slot), and the sheet says "All N
  dishes of this dinner move together." (with the meal type's word).
  The write is the action `move_calendar_slots` (the backend MCP tool's name and input shape, one
  move per call on the web; `confirm: "undo"`, no dialog, since the run is reversible). The
  handler reads both places, then sends one call: one step to an empty place, or both directions
  when the place holds a meal, an atomic swap, never an overwrite. Each call carries calendar
  preconditions (the meal's revision, and the other meal's revision or that the place is empty),
  so a meal that lands in between is refused, read again once, and then reported. A move the
  backend skips is a failure in plain words ("Cooked meals stay where they are.", a safety
  conflict, "no longer on the plan"), never a success. The meal shows on its new day at once
  (optimistic, both meals for a swap), and a refused move takes that layer back. The receipt says
  "Moved to Wednesday" or "Swapped Monday and Wednesday" (naming the meal type only when it
  changed), with Undo; nothing navigates. The client never touches Shopping.
- Departure from native: native shows no receipt on a successful move. On the web every
  consequential plan write (keep, skip, swap, add, remove) is acknowledged with an Undo toast
  (ADR 0005), and `src/app/catalog.test.ts` holds a consequential write to `confirm: "undo"`;
  `move_calendar_slots` is consequential in the backend's MCP vocabulary. So the web keeps the
  receipt with Undo, as its other plan edits do. Failures read the same on both.
- Consequence: Moving a meal keeps its decision and its groceries; nothing is asked for twice. A
  place that also holds a dated reserve (or anything the Plan cannot read) is refused with "Ask
  your agent to move it", the same line Remove uses beside a reserve. A browser agent moves one
  meal per call; chains and multi-meal shifts stay with the backend's own agent, which sends the
  whole list.
