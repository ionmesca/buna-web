# One recipe page

2026-12-26.

**Context.** The same recipe looked different on the public catalog, in this app and in the native app:
the facts were part words and part pills, only some pages showed what a serving is made of, and the
wide page split into two columns. The owner approved one design for all of them. Each surface keeps
what only it needs, and what can look the same does. This replaces
[the recipe page in two columns](2026-12-24-read-page-two-columns.md) (its editor stands) and the
order of [the Read page on the web](2026-10-04-s6-read-page-web.md).

**Decision.**

- **One column on every frame**, at most 680 px wide: picture, title, facts, description, ingredients,
  steps, good to know, how often it was cooked. On a computer the page keeps the phone's reading sizes
  (`data-density="comfortable"`); its bar and menus stay compact.
- **Facts are an icon and a word**, never a pill: time, kcal, the source. The arrow on the source says
  that it leaves Buna. Difficulty is no longer shown, nor a line for servings the
  source did not give.
- **Whom it is for and what it is measured in share one control** beside "Ingredients": minus, people,
  plus, then Metric or US. "Original" is offered only when a recipe mixes both systems.
- **The bar of protein, carbs and fat opens the nutrition table**, which has no section of its own.
- **Ingredients are the food itself**: no square behind it, a bold amount, a ring to tick. Allergens
  follow the list, in the words the recipe came with. A recipe that brings none says nothing, never
  "no allergens", and neither does an empty list.
- **A step says what it uses and what its timer is for.** An ingredient that two steps share says "in
  all", as in Cook ([2026-12-01](2026-12-01-cook-shared-amounts.md)).
- **A tip looks the same everywhere** (`TipNote`), under a step, at the end and in Cook.
- **The household's memory closes the page**: "Cooked 4 times", when last, who liked it, what was said.
- **Cook's bottom bar has one height**, 48 px, for the timer and for Next. A step of over 200
  characters is set a size smaller, so it fits the screen it is read on.

**Consequence.** The loading page stands in the same places as the loaded one. The page reads the same
beside the Library as on its own. The native app takes the same design next.
