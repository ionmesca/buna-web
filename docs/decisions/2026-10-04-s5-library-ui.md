# Library screens: what the web does differently, and why (S5)

- Date: 2026-10-04 (S5)
- Context: Plan 3.4 S5; native `CookbookView.swift`, `CollectionPageView`, `ImportsPageView.swift`,
  `ImportReviewView.swift`, `CollectionCard.swift` (cream tag, b8cabf95). Core decisions are in
  `2026-10-04-s5-library-core.md`.

## Decisions

1. **The URL holds view, query, filters, an open sheet and the import under review** (ADR 0006):
   `/library?view=list&q=…&tags=[…]&cuisines=[…]&time=[30]&sheet=import|collection&review=<job>`.
   Opening a sheet or a review pushes a history entry, so Back closes it; typing, filtering and the
   view toggle replace the entry. The Imports page takes `?review=<job>` too.
2. **Review sheets ask before dropping edits on every dismissal path.** Close, Escape and an
   outside click all ask "Discard your edits?" when anything changed (native disables interactive
   dismissal while edited). Untouched, they close at once.
3. **The Imports card counts what the person owes**, as native: the badge and "N need you" count
   only rows waiting for a caption or the recipe's text. A failed row rests (it is in Imports'
   "Needs you" group, with Try again), and does not badge. Its glyph is native's download.
4. **Shelves.** Collections (Want to Try first), then Cooked (made at least once or given a made
   date; latest first, then most made) and Archived. A shelf with recipes and not one photo wears
   the cream tag with its commonest dish drawn on it (native's rule); otherwise the 2×2 mosaic.
   The tag photo lives at `public/art/tags/tag-cream.webp` (640 px, from native's asset), beside
   P0.2's art, since no shared tag art existed. The rail renders only once collections and
   imports have answered, so a late Imports card never shifts a snapped phone rail.
5. **Only the doors when there is nothing at all.** With every recipe archived the rail stays (so
   Archived and Restore are reachable) and the doors sit under Everything.
6. **A failed later page says so.** "Couldn't load the rest of your library" with Retry under the
   grid (and on collection pages, whose members come from the loaded Library). A failed
   collections query on a collection page says "Couldn't load this collection" with Retry, never
   "This collection isn't here".
7. **A card's ⋯ is the one recipe menu.** The Library renders S6's `RecipeMenu` from
   `domains/recipe` with `from: "library"`: Want to Try, Add to collection (opens the Library's
   picker), Mark as made, Remove from {name}, Archive (asked first, in S6's words); Restore and
   Delete forever on the Archived shelf. A drawer below 700 px and an anchored menu above, as on
   the Read page. Rows the Library cannot open yet (Add to plan, Edit, Share) are left out by the
   menu. Delete forever confirms through the shell's confirm host (`confirmCopy` on
   `destroy_recipe`).
8. **Links in domain UI are real anchors that run navigation actions.** `ActionLink` copies the
   shell's NavLink pattern (an `<a href>` whose plain click runs `open_collection`, `open_imports`
   or `open_recipe`), so new-tab and copy-link work and agents can run the same actions.
9. **No photo, PDF or share-sheet doors on the web.** The empty Library and the import sheet offer
   one link, many links, and the recipe told as text. "Paste many at once" is reachable from the
   link sheet as well as the empty Library.
10. **The fake demo seeds the Library** (`seedLibrary` in `src/backend/fake/demo.ts`, own commit),
    so the fake preview build and shots show a lived-in Library.
11. **`ImportStatus` is not exported.** S2 reads `ImportCard`, `ImportReview`, `useImports` and
    `useImportJob`; the status label is the card's business.
12. **Activity** (`/library/activity`, native `ActivityListView`): reached from a history button in
    the Library's header (native's top-bar Activity). `activityFeed:getHouseholdActivity`, 50 a
    page, Load more on request (it skips ahead by itself only past up to three pages with nothing
   readable, as native does), day groups (Today, Yesterday, weekday, date),
    "actor · 5 min ago", a quiet reason line, and Restore only on a deleted collection the feed
    marks restorable (it undoes the deleting run when the row names one, else
    `restore_collection`). Actors show as the feed names them (`system`, `e2e-seed` on the lane),
    as native does.
13. **The routes render `libraryScreens`** (`Library`, `Collection`, `Imports`, `Activity`), one
    export instead of four, so the domain index stays within its 12. Each screen takes the shell's
    `ScreenFrame` as `Frame`.
14. **An import belongs to the household its form opened in** (release review 2, P1). The import
    sheet (link, many links, told text) and the review capture the household the first time it
    is known and send it as `householdId`. Nothing leaves before then: Import stays disabled and
    the review's read waits (starting unscoped and re-reading scoped would remount the editor).
    If the household can't be read, both say so with Retry instead of waiting forever.
    The sheet runs `import_into_household` (people only, `agent: false`, `householdId` required),
    because the MCP-named `import_recipe` must keep the MCP tool's own fields
    (src/app/catalog.test.ts); `save_import` has no MCP twin and takes `householdId` itself. If
    the person's current household changes in another tab, the form refuses in words and keeps
    what was typed: "You switched to {to} in another tab, so nothing was imported. Close this and
    open it again to import into {to}." / "…so this wasn't saved. Switch back to {from} to save
    it." Agents use `import_recipe` in the current household, as the MCP tool does. The fake
    backend scopes jobs, reads, saves, stops, retries and the list to the named or default
    household, strictly: a job that names no household belongs to none. Its duplicate checks
    (a saved recipe, an open import of the same link) look only inside that household too.
15. **Links a bulk import refused stay in the sheet** (release review 2, P2). The sheet stays
    open with only those links in the field and each one's own reason under it ("1 link wasn't
    imported. It's still here to try again."); the rest import as before. A link whose answer was
    lost on the way back (outcome `unknown`) may already be in, so it is not offered again as a
    refusal: the notice lists it under "We lost the answer for 1 link, so it may have been
    imported. Check Imports before you try it again.", and the field keeps only the confirmed
    refusals. Its Open Imports link shows only once no refusal waits in the field, because
    following it closes the sheet and would drop them.
16. **Back never drops review edits silently** (release review 2, P2), on `/library` and
    `/library/imports` alike (`libraryScreens.useReviewLeaveGuard`). While an edited review is
    open, Back, Forward or a link away is blocked at once and the editor asks its own "Discard
    your edits?"; Cancel stays, Discard edits makes the asked-for move past the blocker. The
    blocker never waits on the answer, so a second Back while the question is up cannot tangle
    history; a jump of several entries is replayed as the same jump, a link as the same link. The Library's own Save, Close and Discard pass by. Closing or reloading the tab with
    edits gets the browser's own prompt.

## Gaps

- Link imports on the seeded e2e lane need a loopback recipe page (B1). The e2e stops a link
  import that is still pulling (a closed loopback port never answers); "Try again" on a failed
  row is proven only on the fake backend.
- Photo and PDF imports, "Remove from Imports" and a server-side search remain follow-ups (core
  doc).
- A Library card's menu has no Add to plan, Edit or Share yet: the Read page wires those from
  its route, and the Library has no add-to-plan sheet of its own. Wiring `onOpen` for them is
  the follow-up.

## Declined from review

- Astra's second review (P3) asked for a test that fails only the Library's second page at the
  backend seam. The fake's `failQuery` fails every run of a query, so it cannot fail page two
  alone; the "Couldn't load the rest of your library" Retry is covered by a component test
  instead. A per-page failure switch belongs to the fake backend's owner, not to S5.

- Astra's third review (P3, the menu swap) asked the Library's browser tests to register the
  recipe actions and prove Mark as made from a card. That action and its Undo belong to S6 and
  are proven on the seeded lane in `e2e/recipe.spec.ts`; the Library's fixture app registers the
  Library's actions only, so the shared menu leaves that row out there by design.

## Consequence

The web's Library matches native's flows and copy; the differences above are the web's honest
ones.
