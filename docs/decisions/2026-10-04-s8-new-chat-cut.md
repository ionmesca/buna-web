# New chat files the sitting and cuts the room at the newest row

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: Native "New chat" files the open session (`agent/sessions:fileSession`) and the room
  starts empty. `listMessages` keeps returning the household's whole thread, filed sittings
  included.
- Decision: `new_chat` reads the newest row (`listMessages {limit: 1}`), cuts the room at its
  `createdAt` (stored in `localStorage` per person and household,
  `buna.chat.cutAt:<user>:<household>`), then files the session. The cut
  happens even when filing fails, because the person asked for a clean room. The result reports
  `filed: false`. Rows at or before the cut leave the room. History still shows them.
- Consequence: The cut is per browser, person and household, and a second device still sees the old rows until its own
  New chat. The open turn keeps streaming through a cut. A backend "room starts at" marker would
  make it household-wide, but that is a contract change for later.
