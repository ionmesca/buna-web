# NameTips

**Purpose.** The one tooltip: an icon-only button's name, and its key if it has one. Web only.

**How it works.** Mounted once in the shell, after first paint. It listens on the document and reads the
button marked `data-tip` (IconButton and Button's icon sizes set it): `aria-label` is the text,
`aria-keyshortcuts` the key. A list of hundreds adds no instance and no listener. The part of a name after
a comma ("Meal options, Miso salmon") is for people who cannot see the row, so the tip leaves it out. `data-tip="right"` puts the name beside a column of icons;
`data-tip="cut"` shows it only while the words on the button are cut short (the household's name).

**States.** Shows after a 450 ms rest or on keyboard focus; the next button along shows its own at once
for 400 ms after. Never on touch. A press, a scroll or Escape puts it away until the pointer or the focus
moves. Nothing while the button's own menu is open.

**Accessibility.** The tip is `aria-hidden`: it repeats the name a screen reader already has.

**Path.** `src/design-system/components/NameTips.tsx`, on `primitives/tooltip.tsx`.
