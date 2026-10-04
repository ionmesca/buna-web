# Shopping's units lens and amounts come from Measure

- Date: 2026-10-04 (S4)
- Context: Native keeps the list's units lens per device and converts grocery amounts honestly
  (spoons stay spoons). S6's Measure domain landed `formatGroceryAmount`, `useUnits` (per device,
  `buna.unitsLens`), `unitsLensOptions("list")` and `UNITS_NOTE`.
- Decision: Shopping formats every amount through `formatGroceryAmount` and opens a Units drawer
  built from `unitsLensOptions("list")` with `UNITS_NOTE` beneath. The header glyph is Measure's
  (Original shows "mix"). Shopping keeps no unit rules of its own; its earlier glyph helper was
  removed.
- Consequence: One lens per device across Shopping and the shared list; changes to conversion
  belong to Measure.
