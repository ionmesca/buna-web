# Icons are generated from the native manifest and pinned Phosphor art

- Date: 2026-10-03 (P0.2)
- Context: The owner ruled Phosphor Regular, with Fill when active (2026-10-02). Native maps 130 semantic
  names to Phosphor glyphs with an optical scale in `tools/icons/manifest.json`.
- Decision: `scripts/tokens/icons.generator.ts` reads the committed manifest and `@phosphor-icons/core`
  (pinned 2.1.1, asserted) and writes `src/design-system/icons/catalogue.gen.ts`: path data per name,
  Fill paths only for the 14 names native draws filled when active, and the optical scale applied
  through the viewBox. The two custom cart glyphs come from `inputs/icons/custom/`. `<Icon name active size label>`
  is the only way to draw an icon.
- Consequence: Screens import `Icon` and an `IconName`; `@phosphor-icons/react` stays out of app code
  (dependency-cruiser), so stock shadcn components that import Phosphor must be routed through `<Icon>`.
