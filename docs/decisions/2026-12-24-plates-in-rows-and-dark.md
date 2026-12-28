# Plates come closer in a row, and pale pictures dim in dark

The plates and their drawings are gone since 2026-12-27-one-system.md; the dimming in dark stays.

- Date: 2026-12-24 (ticket #39)
- Context: a dish with no photo gets a plate with a small drawing. Native drops the drawing under 20 px, so
  every thumb in a row (28 to 72 px) was an empty circle, and in dark the pale tiles (plates, ingredient
  pictures, the cream tag) were the brightest thing on the page. The iPhone app has both faults: its rows are
  56 pt, and its plates have no dark treatment.
- Decision:
  - In a frame up to 80 px the same plate is seen from closer: it fills the tile, and its drawing is 0.62 of
    it. Nothing new is drawn or fetched. Cards and the Read page keep native's layout.
  - In a row, a dish the title does not name holds the wooden spoon, which promises no particular dish.
  - In dark, `picture-dim` (warm paper) is multiplied over plates, ingredient pictures and the cream tag.
    Photos of dishes are never dimmed, and light is unchanged.
- Tried and left: the drawing alone on the cloth's colour (clear, but no longer the plate the recipe wears on
  its card, and it wants four new colours); the whole plate at its old size with a larger drawing (13 px on the
  desktop, too small); a brown veil in dark instead of a multiply (it greys the food).
- Consequence: a new pale picture passes `pale` to `FadeImage`. A change on the iPhone should copy the two
  numbers in `plateLayout`.
