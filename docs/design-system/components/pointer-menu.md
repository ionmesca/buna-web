# PointerMenu

**Purpose.** The right-click and long-press menu of a list (native's `contextMenu` on a card or a row): the
Plan's meals, groceries, the Pantry, the Library's recipes, the recipes on the way and a household's members. One menu for the whole list, however many things it draws.

**Props/data.** `sectionsFor(id)`: the menu of the thing with that `data-menu-for`, as AdaptiveMenu's sections,
asked for as the menu opens. `children`: the list. `className?`.

**States.** The thing whose menu is up wears `data-menu-open`; the list styles it (a row's `muted` ground, a
photo's wash). A gap between things, and a thing with no rows, keep the browser's own menu.

**Actions.** Opens where the pointer or the finger is, after half a second under a finger. A row runs at once and
the menu closes. Destructive rows stand last, after a line.

**The ⋯.** It wears `row-more` (recipes.css): with a pointer it shows while the thing is hovered, has the
keyboard, or has its menu up; a finger always sees it. Its lane is always there, last in the row, or just before
the mark a row ends with (a check, a status circle).

**Accessibility.** Never the only home of a verb: the thing's own ⋯ (or the menu it opens when pressed) carries
the same rows. The keyboard's menu key opens it on the focused thing. Esc closes it.

**Path.** `src/design-system/components/PointerMenu.tsx`. Recipes use it through `RecipeMenuArea`
(`src/domains/recipe`), which brings the one recipe menu's rows.
