# Library core: reads, actions and imports (S5)

- Date: 2026-10-04 (S5)
- Context: Plan 1.7 (Library row), 3.4 S5, native `CookbookView/ViewModel.swift`,
  `Import/ImportsStore.swift`, `Import/ImportDraft.swift`. The web reads Convex directly; native
  reads imports over `/api/v1`.

## Decisions

1. **The whole Library loads, a page at a time.** `recipes:list` (`lean`, `includeDeleted`) in
   pages of 48, each its own live query, with every later page requested as soon as the one before
   answers. Native's search, filters and shelves are local over the whole library (it pages 500 at
   a time), so the web keeps that behaviour instead of switching to `recipes:searchPaged`, whose
   full-text match differs from native's substring match over title, cuisine and tags. The first
   page renders at once; "Everything · 48+" says more is coming. A household library is family
   scale; if one ever outgrows this, search moves to the server first.
2. **Collection pages read the Library pool.** A collection's members come from
   `collections:list` (`memberRecipeIds`, newest filed first) laid over the loaded Library, so
   cards carry time and cuisine like everywhere else. `collections:members` is wired as a paged
   spec for later but not needed while the whole Library is loaded.
3. **Imports use `importJobs:*`** (the REST routes have no CORS). `getVisibleJobs` returns only
   active and recently failed jobs, so stopped and saved rows leave the list at once; the web has
   no "Done" section in practice. `dismissJob` is internal, so **"Remove from Imports" is not
   offered on the web**; failed rows age out after 7 days as on the backend.
   *Superseded:* Remove from Imports came with `importJobs:removeJob` (29 Nov 2026), and since
   24 Dec 2026 `getVisibleJobs` returns the same rows as the iPhone's list: saved and stopped
   imports stay under Done for a week, and a failure the same link has saved since leaves. Photo and PDF imports
   (`attachmentSessionIds`, upload sessions) are not built tonight: a gap.
4. **Row states** follow native exactly (`importRow` in `rules.ts`, 9 kinds; native's tenth,
   "saved as duplicate", needs the summary's `duplicateOfRecipeId`, which `getVisibleJobs` never
   returns for a visible job). "Waiting for a slot" is derived from a pending job with queued work
   after 5 s, like the backend's summary.
5. **The review editor edits title, servings, ingredient lines and step text.** Everything else the
   extraction found (photo, source, tips, timers, nutrition, notes, tags) is sent back unchanged.
   Each review line remembers the extracted line it came from (native keeps step ids the same
   way), and `save_import` carries those origins (`ingredientOrigins`, `stepOrigins`; optional,
   so an agent that omits them is matched by identical text, then by place). A step keeps its own
   tip, timers and photo whatever moved around it, and a doubted line stays marked. When a line was
   added, removed or moved, the index-addressed graph (components, uses, preparation, step
   ingredient uses) is dropped rather than sent pointing at the wrong rows; native drops it for the
   same reason when its graph is not trustworthy. Save needs a title, an ingredient and a step
   (native `canSave`; the backend rejects a recipe without steps). Ingredients are edited as whole
   lines (the backend stores lines), not split into name and amount as native's editor does.
6. **Action names.** MCP names where the job matches (`create_collection`, `rename_collection`,
   `delete_collection`, `restore_collection`, `file_recipes`, `unfile_recipes`, `import_recipe`,
   `cancel_import`, `delete_recipe`, `restore_recipe`); web-only verbs for the rest
   (`retry_import`, `save_import`, `destroy_recipe`, `ensure_trial_collection`, `open_import`,
   `open_new_collection`). `reason`, which the MCP door requires of agents, is not asked of a
   person (the backend requires it only of agent callers). Every write passes the operation id as
   the backend run id, so Undo reverses exactly that run.
7. **+ tiles open sheets.** A tile cannot collect input, so the Library's tiles are navigation
   actions (`open_import` → `/library?sheet=import`, `open_new_collection` →
   `/library?sheet=collection`); the sheet runs the write. One import sheet takes one link, many
   links, or recipe text (native's "From a link" and "Many links" doors share it).
8. **The fake extracts at once.** `importJobs:createJob` on the fake lands in review with a small
   deterministic recipe; a link containing `/fail` fails, `/slow` stays pending. Real extraction is
   exercised only on the local backend with the fake model.

## Consequence

S2 calls `import_recipe` and `save_import` by name and reads `useImports` / `useImportJob`. A
server-side search and the photo door are follow-ups.
