# StillLife

**Purpose**: the picture that says how things stand, first of all on an empty screen: photos of real
kitchen things, cut out the way the catalog shows ingredients. [empty-state.md](empty-state.md)
lists which picture says what.

**Props/data**: `<StillLife name fallback? replay? className? />`. `name` is a key of
`src/design-system/art/still-lifes.ts`: one to four layers on a 160 x 120 stage, each with its
resting place and where it starts. 160 px wide by default; `className` sets another width.

**States**: the first time a picture shows after the app opens, its layers settle into place once (a
lid slides off the pot, a lemon rolls up to the bag), within a second, on `--ease-enter`. After that
it stands still. It starts when all its photos are decoded; its box is reserved, so words never
shift. Photos that fail, or take over five seconds, leave `fallback` in that box, by default the
picture's own glyph. Reduced motion: a 150 ms fade, no movement.

**Loops**: only the `kettle`'s steam, `--animate-steam`, and only while Buna is working. It rises
from the moment the kettle starts to settle until the picture goes; reduced motion holds one wisp
still.

**Cost**: only `translate`, `rotate` and `opacity` change, so nothing is laid out or painted again.
11 to 35 KB a picture, loaded with the screen that needs it, never with the first load.

**Adding one**: only for a new meaning. Same light (soft, upper left), eye level, transparent
ground, no text, no plate of food. Cut each moving part out, save it at three pixels to a stage unit
(four for the basil pots, shown at 200 px; five for `dryingRack`, shown at 256 px), WebP q80, and rest everything on the same
ground line (y 112); only the shelf hangs higher.

**Actions**: none. **Accessibility**: `aria-hidden`; the screen's words carry the meaning.

**Paths**: `src/design-system/components/StillLife.tsx`, `public/art/still-lifes/`.
