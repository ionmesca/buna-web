# StillLife

**Purpose**: the picture that says how things stand, first of all on an empty screen. Most are food
that acts the state out: the peas roll out of their pod, the stone rolls away from its avocado. A few
are kitchen things that settle into place. [empty-state.md](empty-state.md) lists which picture says
what.

**Props/data**: `<StillLife name fallback? replay? working? className? />`. `name` is one of

- `src/design-system/art/food-scenes.ts` (with `import-scenes.ts` and `invite-scenes.ts`): a
  `FoodScene`, its sprites and one function of time that says where each of them is. 320 px wide, or
  160 for a single kernel; in a low window a wide one shrinks with it.
- `src/design-system/art/still-lifes.ts`: one to six layers on a 160 x 120 stage, each with its
  resting place and how it starts. 160 px wide.

`className` sets another width.

**States**: a picture moves once, the first time it shows after the app opens, and stands still from
then on. A scene is over within three seconds and **ends on what is true of the screen**: an empty pod,
an egg still in its shell, a cookie with nothing written on its slip. It starts when all its photos are
decoded; its box is reserved, so words never shift. Photos that fail, or take over five seconds, leave
`fallback` in that box, by default the picture's own glyph. Reduced motion: how it ends, after a 150 ms
fade, no movement.

**An import is popcorn**: `heatingKernel` trembles for as long as Buna reads it, the one picture that
goes on, and tiles side by side are out of step. `working` off is an import that waits for its turn: the
kernel stands still. `PoppedPhoto` is the moment the recipe's photo arrives while someone watches: the
kernel pops and the photo opens out of it. `dudKernel` failed: it burns and falls over without popping.
`coldKernel`: nothing is coming in.

**Cost**: a scene is sampled into keyframes once (`ActedScene`), and only `transform` and `opacity`
change, so the browser moves it off the main thread. Opening a photo clips it, once, at the size of a
tile. 12 to 100 KB a picture, loaded with the screen that needs it, never with the first load.

**Adding one**: only for a new meaning. Same light (soft, upper left), eye level, transparent ground,
no text. Things fall, bounce, roll and wobble (`food-motion.ts`), never the same small drop. Cut each
moving part out and save it at two to three pixels to a stage unit, five for a kernel, WebP q80. A
shadow is its own sprite (`shadow`). What goes out at the right (`leaves`) goes through a soft edge and
never makes the page scroll. Look at every cut on both grounds at four times the size: a hole in
something white only shows in dark.

**Actions**: none. **Accessibility**: `aria-hidden`; the screen's words carry the meaning.

**Paths**: `src/design-system/components/StillLife.tsx`, `ActedScene.tsx`, `PoppedPhoto.tsx`,
`public/art/still-lifes/`.
