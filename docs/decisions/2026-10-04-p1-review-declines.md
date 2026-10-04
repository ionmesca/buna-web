# P1 review: what was fixed and what was declined

- Date: 2026-10-04 (P1, gpt-6-astra review of `release/web-v1...dd81c4d`; no P0 or P1 findings)
- Fixed:
  - P2: Esc did nothing straight after A opened the desktop Ask panel. The panel now takes focus
    on open (unless its content already did) and gives it back on close; the spec covers A, Esc.
  - P2: the Shortcuts sheet hid its keys from screen readers. `Kbd spoken` reads them out there.
  - P3: a phone deep page condensed its title into the bar. Only rooms do now; a deep page keeps
    its back link alone, as native DeepPageNav does.
- Declined, with reasons:
  - P2, real + tiles and filled slots in the e2e spec: no action declares `plusTile` yet and the
    catalog is Lead-owned, so the spec would need test-only actions in the shipped catalog. Tile
    selection is unit-tested (`rooms.test.ts`); each screen package proves its own tiles and slot
    in its spec.
  - P2, swipe down to dismiss the phone + sheet: the shared Drawer's gesture would change the
    layout (panel above a bar that becomes the field). The scrim and ✕ close it. Follow-up for
    whoever polishes the phone chrome.
  - P3, keyboard-opened Shortcuts backdrop and exit still fade, and the phone Ask sheet always
    slides: both motions live in P0.2's Dialog and Drawer primitives, which the shell does not
    fork. The palette, the + sheet and the Shortcuts panel itself open at once.
