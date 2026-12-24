# The recipe editor

- Date: 2026-11-20 (Recipe)
- Context: Native has Edit recipe (`RecipeEditView` over `RecipeEditModel`, BunaNative/Screens),
  opened from the Read page's ⋯ menu and from the import note's Edit. The web had neither, so an
  import that wrote the steps or estimated the amounts could only be closed or archived, never
  fixed (docs/decisions/2026-11-13-read-import-note.md).
- Decision: `/recipes/$recipeId/edit` is the editor, a full-screen cover like Cook (native's
  full-screen cover), opened by the action `edit_recipe` from the ⋯ menu's Edit recipe and the
  note's Edit. It edits what native edits: title, serves, ingredients (name, amount, note), steps
  and tips ("Good to know"). Save runs `update_recipe` (the MCP tool's name; `recipes:update`),
  which sends only what changed, under the run's id, so the acknowledgement offers Undo. It goes
  back where it was opened from (a cold link goes to the recipe's page). Cancel, Escape, Back or a
  link with edits asks "Discard changes?" in native's words; untouched, nothing asks.
- How a save keeps the recipe whole (native's rules, `src/domains/recipe/draft.ts`): a sent array
  replaces the stored one, so every row goes back as stored with only the person's edit applied.
  The source line (`raw`) is kept on every existing row as evidence; an edited name drops the
  taxonomy link (the backend links the typed name again); an edited amount sends the typed
  quantity and unit (ranges like "2–3" included) and drops the old normalised measure; steps keep
  their timers, links, equipment, tip and photo, and their links to ingredients follow a removed
  row instead of pointing at the next food down.
- Departures from native, for now: no drag to reorder steps or ingredients (remove and add
  instead); no live taxonomy lookup while a name is typed (the backend links it on save).
  Save was green at first; since 2026-12-24 it is ordinary ink here and on the import review, as on
  the iPhone (docs/decisions/2026-12-24-iphone-leads.md).
- Contract: the rows carry `section`, `optional` and `amountRange`, which `recipes:update` takes
  but the committed function spec (an October snapshot) predates. The handler sends them with a
  cast and a comment; the next maintainer `inputs:refresh` brings them into the generated type.
  The fake backend's `recipes:update` replaces the sent fields and records them for Undo.
- Consequence: the Read page's menu now offers Edit recipe on a live recipe (in the plan context
  too), before Archive. The import note shows Edit, Archive. Editing a certified import's
  ingredients or steps drops its certification on the backend, as it does from native and MCP.
- First load: the editor ships with its route; only its two actions' metadata and the route's
  entry are up front (about 0.3 KB gzip). That leaves the first load about 0.1 KB under its
  220 KB budget on the production build, so the next first-load addition needs a saving elsewhere.
