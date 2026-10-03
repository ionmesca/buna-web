# TallyTag

**Purpose**: Done's peak-end picture (owner ruling 2026-10-03: Done = the kraft tally tag): a
kraft luggage tag photo with one pen mark per cook, in groups of five.

**Props/data**: `<TallyTag count drawNewest? label? className? />`. `count` counts the cook
just finished (at least one mark, at most 30). Default frame 256 px square, `rounded-card`.

**Layout** (`src/design-system/art/tally.ts`, native `TallyTag.marks`): in a 120 box, group g
of row r starts at x0 = 23 + 58g; uprights at x0 + 11j (y 42 to 80), the fifth a slash from
(x0 − 6, 73) to (x0 + 44, 47); two groups a row, rows 46 apart, the block centred. The box is
190 across, turned 12° clockwise, centred on the tag's label area (the photo is pre-cropped
to the tag's square, so that is the centre). Stroke 3.4, round caps, multiplied into the paper.
Older marks `#3A2F26`, the newest `#E8503A` (`art/tally.art.ts`).

**States**: still (all marks drawn). `drawNewest`: only the newest mark draws, stroke-dashoffset
over `--dur-tally-draw` (350 ms) on `--ease-draw`, 200 ms after mount. Reduced motion: drawn already.

**Accessibility**: `role="img"`, named "Cooked once", "Cooked twice", "Cooked 12 times"
(`label` overrides).

**Assets**: `public/art/tally/tag-kraft.webp` (640 px, 20 KB).
**Paths**: `src/design-system/components/TallyTag.tsx`; native `TallyTag.swift`.
