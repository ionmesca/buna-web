# Art notice

The pictures made for Buna (the set table, still lifes, photo bands, and the recipe and ingredient pictures a self-hosted Buna loads from heybuna.com) are free to reuse under
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0): copy,
change and share them, also commercially, and credit Buna. The copyright holder is the one named in
`LICENSE`.

Not covered, and reserved: the Buna name, its logo (`src/design-system/art/buna-mark.art.ts`) and the
app icons (`public/icons`). A fork uses its own name and icon.

Not Buna's at all: the logos of the agents a person can connect (`agents/*.webp`, except `agents/face-*.webp`).
Each belongs to its maker and stands there only to name it.

## What is here

| Path | What | Source |
| --- | --- | --- |
| `table/<id>.webp` | The set table, eaten and clean plate, the empty pan, the shopping bag and the pantry's shelf (`src/domains/plan/ui`, `src/domains/shopping/ui`, `src/design-system/components/DishPlate.tsx`) | Painted for Buna, Dec 2026 (Codex), cut out, WebP |
| `kitchen/<key>.webp` | A recipe's tins, pans and machines (`src/domains/recipe/ui/YoullNeed.tsx`, `src/domains/cook/ui/StepTools.tsx`) | Painted for Buna, Dec 2026 and Jan 2027 (Codex), cut out and scaled, WebP |
| `food/<id>.webp` | The main ingredients of the Library's filter (`src/domains/library/foods.ts`) | Buna's own ingredient cut-outs, scaled, WebP; `chicken` as the next row |
| `cuisine/<dish>.webp` | One typical dish for each cuisine of the Library's filter (`src/domains/library/cuisines.ts`) | Generated for Buna, Jan 2027 (Codex), cut out and scaled, WebP |
| `still-lifes/<id>.webp` (two to three pixels to a stage unit, five for the kernels) | The food and kitchen cut-outs on empty screens, imports and invites (`src/design-system/art/food-scenes.ts`, `still-lifes.ts`) | Generated for Buna, Dec 2026 (gpt-image-2.5), cut and scaled, WebP q80; `lemon` and `basil` are the catalog's ingredient cut-outs |
| `guests/<id>.webp` | The guests at the sign-in page's table, their six dishes (`dish-<id>`) and the cloth (`src/domains/session/ui/guests.ts`) | Painted for Buna, Dec 2026 (Codex), without eyes: the page draws those. The dishes are the catalog's photos, cut out. WebP |
| `agents/<mark>.webp` | The logos of the agents people connect (`src/design-system/components/AgentTile.tsx`) | Their makers'; the vector files from `@lobehub/icons-static-svg` 1.107.0 (MIT), set on a square, WebP; Grok, Muse, Dot and Duet show their makers' own face of them |
| `agents/face-<id>.webp` | The kitchen robots that agents without a logo go by (the same file) | Painted for Buna, Jan 2027 (Codex), scaled, WebP |
| `people/<id>.webp` | The animals people in a household go by, and the faces they can choose instead (`src/design-system/art/people.ts`) | Painted for Buna, Dec 2026 (Codex), cropped for a circle, WebP. The faces are nobody's portrait |
| `photos/tasting-spoon.webp` | The small photo on the import note (`src/domains/recipe/ui/ImportNotice.tsx`) | Generated for Buna, Dec 2026 (gpt-image-2.5), WebP |
| `photo-bands/<id>.webp` | The whole photo for a saved recipe (`src/design-system/components/PhotoBand.tsx`) | Generated for Buna, Dec 2026 (gpt-image-2.5), the top cut out, WebP q80 |
