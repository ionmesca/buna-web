# PlusTile and PlusPanel

**Purpose.** The "+" sheet's doors. Native `PlusPanel` / `PanelTile` / `PanelRow` (`PlusMenu.swift`).

**Props/data.** `PlusTile({ icon, label, fullLabel?, … button props })`. `PlusPanel({ title, actions, className })`
with `PlusAction = { id, label, fullLabel?, icon, onSelect }`, main action first; at most four (`PLUS_MAX_TILES`).

**States.** Row: equal columns (`auto-cols-fr`) filling the panel, one `--plus-tile-gap` between and around;
each tile `--plus-tile-height` (60) at `rounded-card`, `card` on a `surface` 96% panel over glass, glyph at the
native 24 pt (`--plus-glyph-size`, Icon box 1.3 ×), label under the tile in `text-caption`. List: full-width
`card` rows, glyph leading, the whole verb in `row-title` regular. The row holds only while every label fits its
column whole (measured; no shrinking, no truncation, no tightening); otherwise, and always for one door, the list.
Panel `rounded-panel` (28 = card + gap, concentric).

**Actions.** `onSelect` per door. Press: content register (scale + dim); hover washes the tile.

**Accessibility.** The panel is a named group (the page's name); each door's name is `fullLabel ?? label`, and
the whole column (tile and label) is one button.

**Path.** `src/design-system/components/PlusTile.tsx` (`PlusTile`, `PlusPanel`, `PLUS_MAX_TILES`).

**Web-transfer notes.** Nothing green, nothing highlighted: the main door leads by position only. The popover,
scrim, Ask field and close belong to the shell's + host. Native lets a label tighten letters to 97% before the
list; the web switches at 100% (no letter-spacing shrink tonight).
