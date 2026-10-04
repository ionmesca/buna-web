# The screen header belongs to the route, through ScreenFrame

- Date: 2026-10-04 (P1)
- Context: Native puts a large title, the avatar and a back link on every room, and the desktop
  frame needs a 48 px header with a breadcrumb. The shell cannot know a screen's title, actions or
  back target, and a domain cannot import the shell (depcruise `domains-stay-below-the-frame`).
- Decision: The shell draws the frame (sidebar or tab capsule, the Ask host, overlays). The route
  file composes `ScreenFrame` from `src/shell` (title, optional `actions`, optional `back`) around
  the domain's screen, the same way `RoutePlaceholder` does for the stubs. On the phone the large
  title collapses into a small centred one once it scrolls past; a `back` page shows "‹ Library"
  instead of the avatar.
- Consequence: Screen packages replace a stub by rendering `<ScreenFrame title=…>` around their
  screen in `src/routes/…`; domains stay free of shell imports.
