# AdaptiveMenu

**Purpose.** The one menu: a ⋯, a value to pick, a plus with two doors. Its rows are written once. On the
phone they rise from the thumb as a sheet named after what they act on, as native's ActionDrawer; from
700 px they drop from the control as a menu.

**Props/data.** `label` (what the menu is, for a screen reader, and the phone's title), `title` (the thing
itself, when the title should name it: a person, a recipe), `description` (one line: what is left on a timer,
why an import failed), `picture` (whose menu it is, beside the title), `sections` of `rows`, `trigger`. A row has a `label`, `icon`, `onSelect`, and when they apply
`detail`, `selected`, `destructive` and `stays`. Without a `trigger`, the caller holds `open` and the menu hangs from
whatever was pressed. `side`, `align` and `alignOffset` place it on the desktop.

**States.**
- The glyph leads and the label follows, in both shapes; the chosen row has the green check at its end. A row
  without a glyph can lead with a short `sign` (g, oz).
- On the phone the sheet floats: 8 px from the screen's edges, all corners round, no ✕. A swipe down, a tap
  beside it or Esc closes it.
- A section whose rows all say `selected` is a single choice. With `many` each row goes on and off by itself,
  and the menu stays open. A row on its own that says so is something
  that is on (In Want to Try).
- The destructive row is last in its section, in `error-ink`. On the phone it stays in the same card, as on
  the iPhone, where a card marks a subject and never a danger. The desktop menu puts a line before it.
- Section labels appear only when the menu mixes two subjects (This meal, Recipe).
- `stays` keeps the menu open for another go (Add 1 minute).

**Actions.** A row acts in the same tap that closes the menu, so it may open a file picker. A row that
opens another sheet hands over: on the phone the first sheet stays until the second covers it, so the page never flashes between them. Choosing the current choice again
closes the menu and changes nothing.

**Accessibility.** The phone sheet is a `dialog` named "Recipe actions, Lentil curry"; its rows are buttons, with
`aria-pressed` on a choice. The desktop menu has arrow keys, typeahead, Enter and Esc, and its rows are
`menuitem`, `menuitemradio` or `menuitemcheckbox`. Focus goes into whatever the row opened, then back to the
control.

**Cost.** With a `trigger`, a closed menu is the control and nothing else: the menu mounts the first time it
opens and stays, so a long list pays for the menus people use. The control says `aria-haspopup` and
`aria-expanded` from the start, and the first opening animates and answers the keyboard like every other. A
menu whose row leaves while it is open finishes closing beside the list (`Outlive`, `presence.tsx`).

**Path.** `src/design-system/components/AdaptiveMenu.tsx` (and the phone sheet), `AnchoredMenu.tsx` (the desktop
shape), `menu-rows.ts` (the rows). Screens import AdaptiveMenu only. Stories: `Components/AdaptiveMenu`.

**Web-transfer notes.** Do not write a drawer and a menu side by side for one control: pass the rows here. A
menu opened by a right click stays a menu, and a list with a search field is a `Drawer`.
