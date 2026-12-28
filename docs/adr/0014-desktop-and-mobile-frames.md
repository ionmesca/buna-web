# Two frames: desktop and mobile, with two type densities

Status: accepted, 2026-10-03

At 700 px and wider the app uses a desktop frame: a 240 px sidebar (208 px under 900 px), a main panel
with a list/detail split from 1000 px, a docked Ask panel from 1100 px, the `compact` type density, and
no route animation (keyboard-first, instant). Below 700 px it uses a mobile frame close to the native
app: large titles, a floating tab capsule with a detached + button, the `comfortable` density (native
sizes), safe areas, and a native-like push slide between a room and its deep pages. Both frames render
the same domain screens; only the shell and density differ.

Amended 2026-12-26 (docs/decisions/2026-12-26-page-card-and-panel.md): the main panel is a card that
scrolls by itself, and a recipe opens in a second card beside it once the two have 56rem.

Amended 2026-12-27 (docs/decisions/2026-12-27-one-system.md): the sidebar folds to 60 px of icons, and on a
phone the room's name, its switch, its rows and its bar are larger than native's.
