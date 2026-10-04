# Kitchen fractions pick the closest fraction

- Date: 2026-10-04 (S6)
- Context: Native `RecipeAmount.pretty` (RecipeDetail.swift) takes the first fraction within 0.04 in
  list order, so 2.66 cups reads "2⅝" although ⅔ is closer. The P0.3 interface stub also guessed a
  spaced mixed number ("1 ½ tbsp"); native writes "1½ tbsp".
- Decision: The web keeps native's glyph set, tolerance and unspaced mixed numbers ("1½ tbsp"), but
  picks the closest fraction within tolerance (2.66 → "2⅔"). Everything else in the measure domain
  (conversion table, snapping thresholds, spoons never convert, canonical pair first, count units,
  one decimal for converted amounts, exact ties rounding to even like `String(format:)`) mirrors
  native exactly.
- Consequence: A handful of amounts between two fractions read differently from the phone, always
  closer to the true value. Worth porting to native (`RecipeAmount.pretty`).
