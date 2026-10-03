# Doodle

**Purpose**: the kitchen drawings (30, owner-made), drawn in a 120 box. Five empty screens wear
one (quiet look); plates and tags wear one (colour look). Never beside a B mark.

**Props/data**: `<Doodle name look? draw? lineWidth? delay? className? />`. `name` is a key of
`src/design-system/art/doodles.art.ts` (converted from native `plans/assets/doodles.json`).
`look`: `quiet` (lines in `label-secondary`, no colour blocks, never green) or `colour` (the
drawing's own inks and blocks; artwork, like a photo's colours). `lineWidth` in box units
(3.4 for 96 px and up).

**States**: still (default). `draw`: plays once after mount. Pen schedule (`art/doodle-pen.ts`,
native `DoodlePen`): one line at a time at 520 box units/s, 40 ms pen lift, whole drawing
0.55 to 1.0 s, no line under 80 ms (its time comes out of the long lines), each line
`stroke-dashoffset` on `--ease-draw`. Colour blocks stamp in when the outline closes: opacity
and scale 0.96 → 1 over `--dur-color` on `--ease-enter`. Never pass `draw` inside a scrolling
list or grid. Reduced motion: a 150 ms fade, no pen.

**Actions**: none. **Accessibility**: `aria-hidden`; the screen's words carry the meaning.

**Paths**: `src/design-system/components/Doodle.tsx`; native `DoodleView.swift`.
**Web note**: native's `onceKey` (draw only the first time a screen ever shows) is not ported:
web empties are static on route entry, so nothing on the web draws on per screen yet.
