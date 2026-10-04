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
3. **Menus and sheets.** Phone: bottom drawers (recipe menu, units, nutrition). Desktop: the menu
   and units drop from their trigger; Nutrition is a dialog.
4. **Rows nobody can serve are left out.** A menu row whose action is not registered, or whose
   sheet the host cannot open, is not drawn (never a dead row). Today that hides Want to Try, Add to
   collection (S5 owns the picker and the trial collection) and Edit recipe (no web editor yet).
5. **Acknowledgements.** Mark as made and Add missing are `confirm: "undo"` so they acknowledge as
   native toasts do ("Marked as made"; "Added 5 to shopping list" with Undo, which runs `undo_run`).
6. **Confirms.** Archive and Remove from plan ask first in native copy (Remove from plan also keeps
   Plan's Undo). Delete forever is Library's `confirm: "dialog"`, asked by the shell.
7. **FactTable lives in the recipe domain** until a second surface needs it; then the design system
   takes it unchanged.
8. **Units.** `UnitsMenu` lives in `domains/measure` (Shopping opens the same choices with its own
   trigger): a drawer on the phone, a radio menu on the desktop, the spoons caveat under it.
9. **Two small departures from native's words.** The household line counts in English ("Made 1
   time"; native prints "Made 1 times"), and a pantry match folds slug dashes to spaces, so
   "olive-oil" meets "Olive oil" (native compares them raw and misses). Both are worth fixing on
   native too.
10. **Back is a link.** The ‹ circle and the desktop crumb ("Library › Lemony chickpea stew") are
    real links to the room the page was opened from (`?from=`, else Plan for a meal, else Library),
    so they open in a new tab; a plain click runs the room's go action (Chat has no go action, so
    its back link navigates).
11. **Honest gaps over dead controls.** Add to plan (`plan_recipe`, its + tile and menu row) stays
    off until the when-picker exists. Add missing is all or nothing: a line that fails takes the
    landed lines back under their run, since a failure carries no Undo; if they can't be taken
    back, it says "Added 2 of 5 to shopping list" with Undo and the cart stays for the rest (native
    brings the offer back on any failure; a re-tap restates what landed, BUN-383). After an Undo
    from the toast the cart stays down until the page reopens: native's toast has no Undo, and the
    page has no way to hear about an undo yet. A read that fails after the page
    loaded keeps the page, its gathered rows and servings (also while Retry reloads), with
    "Couldn't refresh this recipe." and Retry.

## Consequences

- S3 and S5 host `ReadPage layout="pane"` beside their lists at 1000 px and wider, and pass `plan`
  (a `ReadPlan` built from their `PlanMeal`) when a meal opened it.
- The route `/recipes/$recipeId` renders the full page. `?slot=&dish=` passes the meal's ids
  without its state until S3's meal read fills it: the page then offers Cook, Share and Archive,
  never Mark as made or Add missing (they would count the meal twice) and no meal verbs yet.
- The recipe on screen (`recipe` screen context) carries `servings`, the stepper's count: Add
  missing scales to it, and S7's `start_cook` can read it for Cook.
