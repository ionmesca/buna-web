# Figtree and the Inter fallback are self-hosted from the native font files

- Date: 2026-10-03 (P0.2)
- Context: The owner ruled Figtree (Inter fallback) on 2026-10-02. The native app bundles the TTFs.
- Decision: The extractor converts the native variable TTFs to woff2 (`public/fonts/Figtree-Variable.woff2`,
  `Figtree-Italic-Variable.woff2`, `BunaInterFallback.woff2`) with their OFL texts. One `@font-face` per
  style covers weights 300 to 900; Inter is a fallback face limited by `unicode-range` to glyphs Figtree
  lacks, at `size-adjust: 94%`. No font CDN, no `@fontsource`.
- Consequence: `font-sans` is `"Figtree", "Buna Inter Fallback", system-ui`. The browser suite proves the
  face loads.
