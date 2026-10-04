# The + sheet shows only declared tiles, and Ask is always its last door

- Date: 2026-10-04 (P1)
- Context: Native's PlusMenu offers a room's doors (at most four) above the Ask field. The doors
  belong to the screen packages; the field belongs to Chat (S8).
- Decision: Tiles come from the registry: actions with `plusTile.room` matching the place
  (`plan`, `shopping`, `library`, or `recipe` on a Read page), available on the current screen,
  sorted by `order`, first four. Keys 1 to 4 pick them outside text fields. Until S8 fills the
  `PlusAskField` slot, the field is a button that opens Ask Buna. The popup's heading takes focus
  on open (not the field), so 1 to 4 work at once. On the phone the tabs and the + step aside while
  the sheet is up, because the glass is translucent. Opened from the keyboard or the palette, it
  appears with no motion.
- Consequence: No action declares `plusTile` yet, so the sheet shows only the Ask door on every
  room tonight; the per-room selection is covered by `src/shell/rooms.test.ts`. A screen package
  adds a door by declaring `plusTile` on its action, never by touching the shell.
