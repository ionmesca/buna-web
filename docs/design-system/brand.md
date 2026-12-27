# Buna's look

What an agent or a contributor needs to keep Buna looking like Buna. The Buna name, its logo and the
app icons are reserved: Apache-2.0 gives no right to them, and a fork needs its own.

## The logo

- **The b** (`BunaTile`, `BunaMark`): one solid, rounded b, leaning a little. On its square it is mint on
  deep green. Use it for icons and for a page that has a title of its own.
- **The name** (`BunaName`): "buna", drawn. Use it where Buna introduces itself: the sidebar, sign-in,
  the welcome.
- **Never both together.** The b beside the name reads as two b's.
- No effects: no gradient, outline or shadow, no other colour, and nothing redrawn by hand. The shapes
  live in one file, `src/design-system/art/buna-mark.art.ts`.

## The b at work

- **Loading** (`BunaLoader`): a round line goes round in the belly of the b. The only spinner.
- **Opening the app** (`Splash`): the belly opens, a slice of fruit turns in it, and the opening grows
  until you are in. Once per visit.
- **A timer** (`BunaStopwatch`): the top of the b pops up like the button of a stopwatch and the line
  runs down.
- Lists and pages that wait keep their skeletons. A loader is for one thing being worked on.
- Everything stands still under reduced motion.

## The greens

| Token | Light | Dark | For |
|---|---|---|---|
| `logo-ground` | #173A24 | #C8F2C9 | The logo's square, and the name |
| `logo-ink` | #C8F2C9 | #173A24 | The b on its square |
| `action-affirmative`, `brand` | #2B7C37 | #358540 | What a person taps, and the b at work |
| `success-surface`, `success-ink` | | | Something running well or done |
| `resting` | #CDC4B6 | #6B6356 | The b before it starts: a timer that waits |

One affirmative green button per view. Blue only means "this needs you"; it is not a brand colour.
The brighter greens of Buna's campaigns do not come into the app.

## Food

Food is photographed or painted, never drawn by code, and it is the most colourful thing on a page. The
logo is not placed on food, and shapes made from the b are not used as controls.
