# IngredientThumb

**Purpose.** The square of an ingredient, grocery or pantry item, the same everywhere. Native
`IngredientThumb`.

**Props/data.** `imageUrl?`, `category?` (the backend's word or an aisle, picks the glyph), `size` (40),
`desktopSize?`, `dimmed?` (checked off, gathered), `bare?` (inside a pill, which already holds the food: no square).

**States.** The aisle's glyph on `muted` until the picture covers it, and for good if it fails. The picture
is a cut-out on that same `muted`, with no outline. Radius 12, or 8 under 40 px; one glyph proportion at every size.
A photo still on white loses the white in light and fills the square in dark. No known aisle: the bag. The map is `art/aisles.ts`, the only one.

**Accessibility.** Decorative; the name is beside it.

**Path.** `src/design-system/components/IngredientThumb.tsx`.
