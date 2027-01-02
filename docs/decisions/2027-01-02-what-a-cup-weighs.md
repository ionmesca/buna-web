# What a cup and a stick weigh

2027-01-02.

**Context.** In metric, "1 stick butter", "4 packages cream cheese" and "1 cup sugar" stayed as the
recipe wrote them, which says nothing to a cook with a scale
([amounts a cook can measure](2026-12-26-amounts-a-cook-can-measure.md)). The backend now says what
such a line weighs (`weight`), from the line itself or from a chart, and only for foods it is sure of.

**Decision.**

- In metric, a line with a weight reads in grams: on the recipe page, in Cook's list and on a step's
  ingredients. A step that takes half the cup says half the grams.
- Spoons stay spoons, in the list and in a step, also when the backend knows their weight.
- A cup in a step's words reads in grams only when it is surely the step's own ingredient. "½ cup
  peanut butter" is not weighed as the butter, nor cooked rice as dry. When two foods could be
  meant, the words keep the cup and the ingredients under them have the grams.
- At the recipe's own servings the weight is said as it is ("113 g"); scaled, it rounds to what a
  scale shows ("225 g").
- A pack's usual size reads "about 910 g", because packs differ.
- Original and US stay as written. A stick counts as a US measure in the units choice. A pack counts
  as neither, so Original stays in the choice beside metric.
- Cook lists the ingredients in the recipe's own parts ("Crust", "Filling"), as the recipe page does.

**Consequence.** A line the backend does not know keeps its cup. Liquids stay millilitres. Sticks and
packs inside a step's words stay as written, above ingredients in grams. Shopping and the native app
still say these lines as written.
