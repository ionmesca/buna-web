# IngredientThumb

**Purpose.** The square of an ingredient, grocery or pantry item, the same everywhere. Native
`IngredientThumb`.

**Props/data.** `imageUrl?`, `category?` (the backend's word or an aisle, picks the glyph), `size` (40),
`desktopSize?`, `dimmed?` (checked off, gathered), `bare?` (a recipe's food: no square under it in light).

**States.** The aisle's glyph on `muted` until the photo covers it, and for good if it fails. Radius 8 and
one glyph proportion at every size. In dark the picture (not the glyph) is dimmed by `picture-dim`. No known aisle: the bag. The map is `art/aisles.ts`, the only one.

**Accessibility.** Decorative; the name is beside it.

**Path.** `src/design-system/components/IngredientThumb.tsx`.
