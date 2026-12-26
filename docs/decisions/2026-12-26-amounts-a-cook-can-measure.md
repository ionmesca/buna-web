# Amounts a cook can measure

2026-12-26.

**Context.** Amounts were converted as numbers, not as cooking: a cup of grated cheese read "240 ml",
12.5 g at five times read "62½ g", 250 g at five times "1250 g", and the words of a step kept the old
amounts and degrees while the list above them changed. The public catalog had solved this for the
shared recipe page ([one recipe page](2026-12-26-one-recipe-page.md)).

**Decision.** A recipe's amounts follow the catalog's rules, on the recipe page and in Cook:

- A cup turns into millilitres only for a liquid. Any other cup is what the import weighed it as, or
  stays a cup.
- Scaled and converted amounts round to what a scale or a spoon can measure. The recipe's own number
  is never rounded beyond decimals no scale shows.
- 1000 g and up reads in kilos, a splash of liquid in spoons, and under a quarter of an ounce stays
  in grams.
- A unit agrees with its number: "5 bunches", "¾ clove".
- In a step's words, an amount whose food follows it, or stands right before it, follows the
  servings. Every amount and oven degree follows the units. What this cannot read for sure stays as written: what
  each piece gets, a tin's size, a pair in another language, "20°C less".
- When any number in the words stays, such as the water or "make five wells", a line says which
  servings it is for: under "Steps" on the recipe page, in the step itself in Cook.

**Consequence.** The native app says these the older way until its next release takes the same rules,
so until then the two can differ by a rounding. A Shopping line keeps its decimals: it has no recipe to be scaled from.
