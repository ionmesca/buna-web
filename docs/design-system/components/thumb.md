# Thumb

**Purpose**: a square dish photo (native `DishThumb`) with the image outline and one loading
grammar: muted ground, then the photo, or a clean plate when there is none (`dish-plate.md`). A photo is never dimmed.

**Props/data**: `<Thumb src alt size? radius? className? />`. `size` in px (or size by
`className`; default 64). `radius`: `row` (default), `card`, `chip`.

**States**: loading (`bg-muted`, then the `shimmer` after the 150 ms grace); loaded (fades in 250 ms `ease-out` after
decode, or at once when `img.complete` at mount); no `src` or a load error (the plate
at once, never a spinner, never a logo).

**Accessibility**: `alt` describes the photo; pass `""` when the title beside it names the dish.

**Paths**: `src/design-system/components/Thumb.tsx`; native `DishThumb.swift`.
