# History is a dialog; a past sitting is a URL

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: Native opens History as a sheet over the room and shows a past sitting read-only
  inside it. On the web a past sitting should be linkable and survive a reload.
- Decision: The History button opens a Dialog listing filed sittings, newest first, named by
  what they did (the backend's titles). Picking one opens `/chat?session=<id>`, titled "Past
  chat", read-only (no Undo, no Use, no retries) with "Back to today". Other search keys, such as
  the shell's `?ask=1`, pass through.
- Consequence: Back and Forward move between today and past sittings. On a phone the dialog sits
  at the bottom like a sheet. The open sitting never appears in History.
