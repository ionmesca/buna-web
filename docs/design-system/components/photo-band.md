# PhotoBand

**Purpose**: a whole still-life photo, edge to edge, for a moment worth one. Its tallest thing
stands out over the photo's top edge. Every other state shows a [still life](still-life.md).

| `name` | Says | Where |
|---|---|---|
| `table-for-four` | There's a place set for you | An invite to join a household |
| `basil-in-leaf` | It's grown, it's yours | An import that is already in the Library |
| `pavlova` | A cloud, piled high | The household just got Cloud Plus (a [callout](callout.md)) |

**Props/data**: `<PhotoBand name fallback? standsOut? className? />`. `className` sets the width. Through
`EmptyState` it is `photo`; a session page takes it as `photo` on `AuthPage`.

**Look**: the full width of the page, card or sheet, never a small tile. No rounded corners, no fade
into the page, a clean lower edge. The same photo in light and dark. It takes
at most half the window's height: past that its foot is cut, never its top. A phone on its side (480 px
tall or less) goes without.

**On a card** (`standsOut`, through `Callout`'s `picture`): the photo takes the card's rounded top
corners and starts at the card's top edge; what rises above it stands out over that edge. The file is
drawn twice (photo, object) and both rise 14 px into place over 620 ms as the photo fades in. Reduced
motion: the fade only. Its height is never capped there, so the two layers stay lined up.

**States**: the box is reserved, so the words never shift. The photo fades in over `--dur-color` once
it has loaded. One that can't load, or takes over five seconds, leaves `fallback` in the same box.

**Adding one**: only for a moment, never for a screen that empties again or a failure. One file in
`public/art/photo-bands`, with its size and `rise` (how many top rows are the object alone) in
`PHOTOS`: the photo from a little way down its tallest thing, with the
same photo's cut-out of what stands above that line on transparent ground.

**Accessibility**: `aria-hidden`; the words say it.

**Paths**: `src/design-system/components/PhotoBand.tsx`; native `PhotoBand.swift`.
