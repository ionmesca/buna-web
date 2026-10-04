# Navigation is actions, named for the place

- Date: 2026-10-04 (P1)
- Context: Keys, the palette, sidebar links, tabs and later WebMCP must all move through one door.
- Decision: `go_plan`, `go_shopping`, `go_library` (P, S, L) and `go_settings` are phase `orient`,
  titled with the bare room name so the palette and the Shortcuts sheet group them under "Go to".
  `open_ask` (A) toggles `?ask=1`; `open_plus` (C), `open_palette` (⌘K) and `show_shortcuts` (?)
  open ephemeral overlays, one at a time, kept out of the URL. Links are real `<a href>`s whose
  plain click runs the action. Single letters work only on the desktop frame, outside text fields,
  while turned on, and never while the palette is open (letters there are a search). A key two
  actions share goes to the one whose `available` holds on the live screen context (C is Cook on
  an open recipe once S7 lands, + everywhere else).
- Consequence: Screen packages add their own `go_*`-style actions the same way; nothing calls
  `router.navigate` directly except the runner's navigate host.
