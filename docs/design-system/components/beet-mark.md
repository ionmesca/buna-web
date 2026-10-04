# BeetMark

**Purpose**: the one B mark (one continuous stroke), bare or inside a filled square.

**Props/data**: `<BeetMark label? draw? className? />` is the bare 29 × 33 mark, sized by the
caller (default `h-[1em]`) and coloured by `currentColor`. `<BeetMarkTile side tone label? draw?
className? />` is the mark in a square of `side` px: `tone="logo"` on `bg-logo` (sidebar logo
square, favicon, touch icons), `tone="brand"` on `bg-brand` (the sign-in chip, in-content brand
moments); the mark is `ink-on-solid` in both. Corner radius 25% of the side (native BrandChip, 16 on 64).

**Clear-space rule (binding, owner 2026-10-03)**: inside any container the ink, stroke included,
is 56% of the side tall and its area centroid sits at 50% across, 49% down (centre by centroid,
not bbox). For the stroked mark that is a box 0.5652 × side tall, centred 0.0257 × side right of
and 0.0137 × side above the square's centre (`src/design-system/art/beet-mark.ts`).
`BeetMark.browser.test.tsx` rasterises the tile and measures the ink at 64, 256 and 512 px,
mirroring native `BunaIconTests`.

**States**: at rest (drawn); drawing on (`draw`: stroke-dashoffset 1 → 0, 1.2 s `--ease-out`,
once, brand moments only, never chrome); reduced motion shows it drawn.

**Actions**: none. **Accessibility**: decorative (`aria-hidden`) unless `label` is passed
(`role="img"`). The tile is one SVG, so it also serialises as a favicon.

**Paths**: `src/design-system/components/BeetMark.tsx`; native `BunaNative/Components/BeetMark.swift`.
The installable app's icons (`scripts/pwa/art.ts`: favicon, touch icon, manifest icons) are drawn
from the same geometry; `scripts/pwa/pwa.test.ts` measures the rule on their pixels.
