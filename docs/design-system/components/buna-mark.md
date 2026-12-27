# BunaMark

**Purpose**: the logo in its three shapes. The rules for using them are in
[brand.md](../brand.md); the shapes come from `src/design-system/art/buna-mark.art.ts`.

**Props/data**: `<BunaMark label? className? />` is the bare b, sized by the caller (default
`h-[1em]`) and coloured by `currentColor`. `<BunaTile side label? className? />` is the b on its
square: `logo-ink` on `logo-ground`, corners 25% of the side. `<BunaName label? className? />` is the
written name, drawn, in `logo-ground`; its label is "Buna" unless the caller passes an empty one
because its own name says it already.

**The b never stands beside the name**: it reads as two b's. A place shows one of them.

**Clear space**: on its square the b is 63% of the side tall and in the middle, measured by its
edges. `BunaMark.browser.test.tsx` measures it off the pixels, like native `BunaIconTests`.

**States**: one, at rest. The b at work is [BunaLoader](buna-loader.md), the b as a clock
[BunaStopwatch](buna-stopwatch.md).

**Actions**: none. **Accessibility**: the b is decorative (`aria-hidden`) unless `label` is passed.

**Paths**: `src/design-system/components/BunaMark.tsx`; native `BunaNative/Components/BunaMark.swift`.
The installable app's icons (`scripts/pwa/art.ts`) are drawn from the same shape, and
`scripts/pwa/pwa.test.ts` measures them too.
