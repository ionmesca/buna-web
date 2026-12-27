# Art notice

The pictures made for Buna (Plate Studio plates, still lifes, photo bands, the tag texture, the kitchen
doodles, and the recipe and ingredient pictures a self-hosted Buna loads from heybuna.com) are free to reuse under
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0): copy,
change and share them, also commercially, and credit Buna. The copyright holder is the one named in
`LICENSE`.

Not covered, and reserved: the Buna name, the beet mark (`src/design-system/art/beet-mark.ts`) and the
app icons (`public/icons`). A fork uses its own name and icon.

## What is here

| Path | What | Source |
| --- | --- | --- |
| `plates/<id>.webp` (2048 × 1024) and `plates/<id>-512.webp` (512 × 256) | The 16 Plate Studio 2:1 table shots a photoless dish can be served on (`src/design-system/art/plates.ts`) | Native `tools/plate-studio/library/wide/<id>.jpg`, WebP q82 |
| `still-lifes/<id>.webp` (two to three pixels to a stage unit, five for the kernels and `drying-rack`) | The food and kitchen cut-outs on empty screens, imports, invites and Done (`src/design-system/art/food-scenes.ts`, `still-lifes.ts`) | Generated for Buna, Dec 2026 (gpt-image-2.5), cut and scaled, WebP q80; `lemon` and `basil` are the catalog's ingredient cut-outs |
| `photos/tasting-spoon.webp` | The small photo on the import note (`src/domains/recipe/ui/ImportNotice.tsx`) | Generated for Buna, Dec 2026 (gpt-image-2.5), WebP |
| `photo-bands/<id>.webp` | The whole photo for a saved recipe (`src/design-system/components/PhotoBand.tsx`) | Generated for Buna, Dec 2026 (gpt-image-2.5), the top cut out, WebP q80 |
| `tags/tag-cream.webp` | The paper tag texture | Made for Buna |
| `src/design-system/art/doodles.art.ts` (code, not a file here) | The 30 kitchen drawings | Native `plans/assets/doodles.json` |
