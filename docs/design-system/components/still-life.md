# StillLife

**Purpose**: the picture that says how things stand, first of all on an empty screen: photos of real
kitchen things, cut out the way the catalog shows ingredients. [empty-state.md](empty-state.md)
lists which picture says what.

**Props/data**: `<StillLife name fallback? replay? steaming? className? />`. `name` is a key of
`src/design-system/art/still-lifes.ts`: one to six layers on a 160 x 120 stage, each with its
resting place and how it starts (place, turn, size). 160 px wide by default; `className` sets another
width.

**States**: the first time a picture shows after the app opens, its layers settle into place once (a
lid slides off the pot, jars are set down on their shelf, a seedling grows), within a second, on
`--ease-enter`. Each thing moves the way it would, never the same small drop. After that it stands
still. It starts when all its photos are decoded; its box is reserved, so words never
shift. Photos that fail, or take over five seconds, leave `fallback` in that box, by default the
picture's own glyph. Reduced motion: a 150 ms fade, no movement.

**Loops**: only the `kettle`'s steam, `--animate-steam`, and only while Buna is working. `steaming`
off leaves a cold kettle: an import that waits for its turn. Steam comes up from nothing, and kettles
side by side start at different times. Reduced motion holds one wisp still.

**Cost**: only `translate`, `rotate`, `scale` and `opacity` change, so nothing is laid out or painted again.
11 to 50 KB a picture, loaded with the screen that needs it, never with the first load.

**Adding one**: only for a new meaning. Same light (soft, upper left), eye level, transparent
ground, no text, no plate of food. Cut each moving part out, save it at three pixels to a stage unit
(four for the basil pots, shown at 200 px; five for `dryingRack`, shown at 256 px), WebP q80, and rest everything on the same
ground line (y 112); only the shelf hangs higher. The pieces must add up to the photo again at rest.
Look at every cut on both grounds at four times the size: a hole in something white only shows in dark.

**Actions**: none. **Accessibility**: `aria-hidden`; the screen's words carry the meaning.

**Paths**: `src/design-system/components/StillLife.tsx`, `public/art/still-lifes/`.
