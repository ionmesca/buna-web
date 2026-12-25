# DishPlate

**Purpose**: the face of a dish with no photo (native `PlatePlaceholder`): the Plate Studio
plate it would be served on, with a small drawing of the dish when the title says what it is,
and a plain plate when it does not. Never a B tile (owner ruling 2026-10-03).

**Props/data**: `<DishPlate dish? size? alt? className? />`. `dish` is the title;
`dishKind(title)` (`src/design-system/art/plates.ts`) reads it like native `DishKind(title:)`:
whole words, case and accents folded, "&" as "and", the last-named kind wins ("Avocado & egg
toast" is bread), and where two phrases end on the same word the longer one wins ("Steak
frites" is meat, "Tuna steak" is fish, "Cauliflower steak" is greens). No match is `unknown`
(the plain `side-lipline-ink` plate, never a green ring). 16 kinds and their plates, rims and
drawings come from native main (ecc43a67 plus 43cc9429), so a recipe wears the same plate on both.
`size`: `thumb` (default frame 64 px, `rounded-row`, the 512 px photo), `card` (4:3,
`rounded-card`), `hero` (4:3, square corners); `className` overrides the frame.

**Layout (native)**: every plate is a 2:1 table shot whose centre square is the square render.
It fills the frame's height up to 2:1 and its width beyond, so a square frame shows the plate
close up and a wide frame shows the whole plate on its table. The drawing (`Doodle`, colour
look, still, `mix-blend-mode: multiply`) is 0.75 × rim × the plate's square, its line never
under 1.4 px on screen, and dropped under 20 px.

**States**: loading (`bg-muted`, and the `shimmer` once the 150 ms grace has passed; still under reduced
motion); shown (fades in 250 ms `ease-out`, or at once when cached, with neither). Photos carry their own light: no dark variant. Always still.

**Accessibility**: decorative by default (`alt=""`); the title beside it names the dish.

**Assets**: `public/art/plates/<id>.webp` (2048 × 1024) and `<id>-512.webp`, 16 plates, 836 KB in all.

**Paths**: `src/design-system/components/DishPlate.tsx` (also `PlateArt`) and `FadeImage.tsx`
(`ImageFrame`, `FadeImage` and `PHOTO_WASH`, shared with every picture); native `PlatePlaceholder.swift`.
