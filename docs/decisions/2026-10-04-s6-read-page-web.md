# The Read page on the web

- Date: 2026-10-04 (S6)
- Context: Owner ruling 1 (Read is today's native page: RecipeReadView, RecipeBody, RecipeMenu,
  FloatingGlassBar+Recipe), plan 3.4 › S6, ADR 0014 (two frames). Native's bar is the shell's tab
  capsule morphing into the recipe row; its menus and sheets are bottom drawers.

## Decisions

1. **Bar.** Phone: a glass capsule standing where the tabs were (P1's tabs recede on a deep page;
   the + stays beside it), with native's verbs and gates: Cook (or Add to plan for a suggested meal),
   Mark as cooked and Swap for a plan meal whose turn allows them, the cart "+N" only with no meal
   behind the page. Desktop: a sticky 48 px bar at the top of the page or pane carrying the same
   verbs as labelled buttons, the ⋯ menu and Cook with its key hint (shown only when start_cook
   declares the C shortcut). Consequence: the shell keeps no recipe-bar slot; Read draws its own.
2. **Frames and widths.** The phone frame gets native's layout (280 px full-bleed hero melting into
   the page, ‹ and ⋯ circles pinned over it). The desktop frame lays out from the page's own width
   (container `read`): under 900 px one column at most 616 px wide with a 160 by 120 picture beside
   the title; from 900 px a 1120 px page, the picture at 42 % beside the title and the ingredients in
   a sticky 340 px column beside the steps. `layout="pane"` swaps back for the title and a close ✕.
   (Since 2026-12-24 the wide page is two columns from the top:
   [the recipe page in two columns](2026-12-24-read-page-two-columns.md).)
3. **Menus and sheets.** Phone: bottom drawers (recipe menu, units, nutrition). Desktop: the menu
   and units drop from their trigger; Nutrition is a dialog.
4. **Rows nobody can serve are left out.** A menu row whose action is not registered, or whose
   sheet the host cannot open, is not drawn (never a dead row). Today that hides only Edit recipe
   (no web editor yet). Want to Try and Add to collection come from the Library (POL F58, below).
5. **Acknowledgements.** Mark as made and Add missing are `confirm: "undo"` so they acknowledge as
   native toasts do ("Marked as made"; "Added 5 to shopping list" with Undo, which runs `undo_run`).
6. **Confirms.** Archive asks first in native copy. Remove from plan follows the Plan (Lead ruling
   2026-10-04, S3's "Removing a meal is undone, not confirmed"): it takes effect at once and the
   toast's Undo brings it back, with no dialog. Delete forever is Library's `confirm: "dialog"`,
   asked by the shell.
7. **FactTable lives in the recipe domain** until a second surface needs it; then the design system
   takes it unchanged.
8. **Units.** `UnitsMenu` lives in `domains/measure` (Shopping opens the same choices with its own
   trigger): a drawer on the phone, a radio menu on the desktop, the spoons caveat under it.
9. **Small departures from native's words.** The household line counts in English ("Made 1
   time"; native prints "Made 1 times"), and a pantry match folds slug dashes to spaces, so
   "olive-oil" meets "Olive oil" (native compares them raw and misses). A recipe the household
   doesn't have reads "This recipe isn't here" / "It may have been archived or deleted.", as the
   web's collection page does, not native's "Couldn't load this recipe" (which reads as a network
   failure; a failed read keeps it, with Retry). All are worth carrying to native.
10. **Back is a link.** The ‹ circle and the desktop crumb ("Library › Lemony chickpea stew") are
    real links to the room the page was opened from (`?from=`, else Plan for a meal, else Library),
    so they open in a new tab; a plain click runs the room's go action (Chat has no go action, so
    its back link navigates).
11. **Honest gaps over dead controls.** Add missing is all or nothing: a line that fails takes the
    landed lines back under their run, since a failure carries no Undo; if they can't be taken
    back, it says "Added 2 of 5 to shopping list" with Undo and the cart stays for the rest (native
    brings the offer back on any failure; a re-tap restates what landed, BUN-383). After an Undo
    from the toast the cart stays down until the page reopens: native's toast has no Undo, and the
    page has no way to hear about an undo yet. A read that fails after the page
    loaded keeps the page, its gathered rows and servings (also while Retry reloads), with
    "Couldn't refresh this recipe." and Retry.

12. **A plan meal's Read page reads its meal (2026-10-04, after S3).** There is no by-id read, so
    Plan's `MealRead` reads the calendar from as far back as History shows (45 days) to the end of
    the horizon and picks the meal by `slot` and `dish`; `readPlanOf` turns it into the page's
    `plan`: status, today/past/future, swaps, one-of-many, the day and meal ("Tomorrow · Dinner"),
    the agent's reason, and its day, which Remove passes so the plan finds the meal however far
    back, and its version: the meal's status verbs (Mark as cooked, I cooked it already, Skip,
    a suggestion's Add to plan) send it as `expectedVersion` with the dish, so a swap that lands
    after the read is refused, never deciding a dish the page does not show; a refused cook says
    Cook's words, "Someone changed this dish on the plan, so it wasn't marked cooked." (release
    review 2, as S7's `finish_cooking` guards Cook's Done). The full page (`?slot=&dish=`) and the pane both use it. Until the meal is read the page
    offers nothing that could count it twice. Once read, a meal outside that window, gone, or now
    holding another recipe than the page shows (a stale link after a swap) leaves the page as just
    the recipe, so Cook never marks the wrong dish; a reload (the day turning, a Retry) keeps that
    verdict, and a read that fails shows "Couldn't load this meal" with Retry and the way out
    (Close in the pane, back to the room on a page) instead of verbs it cannot vouch for. Swap
    opens Plan's swap drawer (native's chooser), never a blind swap; once the swap lands a page
    moves to the meal's new recipe and the pane follows the meal. On desktop a meal's recipe opens
    beside Plan's list as
    `/plan?read=<slotId>[:<dishId>]&servings=` (the row stays a real link to its page, for a new
    tab); from 1000 px of main the pane sits beside the list (`ListDetail`, shell), narrower it
    takes the panel until ✕. The phone opens the page and leaves `read` unread. The row being read
    shows as current.
13. **Add to plan opens Plan's sheet with the recipe chosen (2026-10-04, after S3's
    `open_add_meal { recipeId }`).** `plan_recipe` (the menu row on a Library card and on a Read
    page that is not a plan meal, the + tile, the palette) opens where `open_add_meal { recipeId }`
    opens, `/plan?sheet=add-meal&recipe=<id>`, always the recipe's id, never a link's slug: the
    sheet asks only "Choose a day and meal", and its one Add to plan writes `replace_slot` with the
    "Added to …" toast and Undo (native's "from recipe" sheet). Recipe names that address instead
    of importing Plan's handler, since Plan reads Recipe. A plan meal's page offers no Add to plan;
    a suggestion's primary keeps it on the plan as before. Opening the sheet on the Plan (the +
    tile, the palette) now keeps the Plan as it is, its view and the Read pane with its servings,
    as the Plan's own Add buttons and closing the sheet already did; a meal's open sheet gives way
    to it, one sheet at a time.

14. **Read's menu is the Library card's menu (POL F58, 2026-10-04).** Native's RecipeMenu is one
    menu wherever a recipe is: Add to plan, Want to Try, Add to collection, Mark as made, Share,
    Archive for a recipe; a plan meal's verbs above the same recipe group. Recipe cannot import the
    Library (it reads Recipe), so the host hands the page a `ReadFiling` from the Library's
    `useRecipeFiling()`: the household's Want to Try state for the recipe (run with the Library's
    `file_recipes` / `unfile_recipes`) and its collection picker, which the page draws with its
    menu. Without a host that carries it, or before the collections load, those rows are left out
    (native's `Trial` is nil then too). The phone sheet names its recipe when it covers a card.
15. **Polish (POL F61, F69, F74, F75, 2026-10-04).** The phone page dissolves rows into cream under
    the ‹ and ⋯ circles once the hero has scrolled away (native's 120 pt EdgeScrim, plateau 0.45;
    frost dropped under Reduce Transparency). The desktop title is native's 28 (the display role;
    the compact title role is 24) and sits level with the top of the picture. A plan meal's line
    always names its day and, for one dish of several, which one ("Today · Dinner · 2 of 2 dishes",
    native's `contextSubtitle`). The desktop cart reads "Add 5 to shopping list" (native's label);
    the phone keeps the icon and count. While a pane loads from a plan row, C already cooks it.

## Consequences

- Plan hosts the pane (`/plan?read=`); S5 hosts `ReadPage layout="pane"` the same way, inside
  `ListDetail`, when the Library lands.
- The route `/recipes/$recipeId` renders the full page; with `?slot=&dish=` it renders Plan's
  `MealRead`. Until the meal is read the page offers Cook, Share and Archive, never Mark as made or
  Add missing (they would count the meal twice) and no meal verbs.
- Plan's recipe links come from `recipePath`. Its Cook links stay spelled out in Plan: Cook reads
  Plan, so Plan importing Cook's `cookPath` would be a cycle.
- The recipe on screen (`recipe` screen context) carries `servings`, the stepper's count: Add
  missing scales to it, the C key's `start_cook` reads it, and the Cook button passes it, so two
  serves on the page are two serves in Cook.
- Cook and Done return to Read through `recipePath(id, meal, servings)`; cook's `readPath` is gone.
