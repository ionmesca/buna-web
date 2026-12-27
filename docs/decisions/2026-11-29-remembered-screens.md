# Remembered screens: a cold open draws the last Plan, Library and Shopping

- Date: 2026-11-29 (Speed)
- Context: a cold open waited for the session, then the Convex token, the socket and every first
  read before the Plan, the Library or Shopping showed anything but skeletons. The iPhone app
  already paints from disk on launch: the Library from `CookbookSnapshotStore` and the Plan from the
  widget snapshot, both display-only, with edits held until live data arrives, and both wiped on
  sign-out (`LocalCacheReset`).
- Decision: web does the same through one generic seam. A `QuerySpec` (or `PagedSpec`) marked
  `remember` keeps its last live answer in `localStorage` for the signed-in account
  (`src/backend/memory.ts`), and the next open draws it while the live read loads; the live answer
  replaces it the moment it arrives. Marked: the household and instance status, Plan's upcoming and
  history windows, the Library's pages and collections, and Shopping's list and pantry. Not marked:
  the session gate's reads (the gate never waits for them, and a remembered "needs onboarding" or
  "no household" would send someone somewhere the live answer would not), chat, settings, share
  credentials and anything a deep page reads. Since 26 Dec 2026 also marked, because their late
  answers moved or flashed what was already drawn: the visible imports (the Library's shelves wait for
  them), Shopping's left-out staples, the instance owner's setup status (Plan's card stands above the meals) and the signed-in
  person (the account button's initial).
- Paint-only: an action with `effect: "write"` asked for while a remembered answer is on screen
  waits (at most 8 s) for the live answers before it runs, so a change is never made from a row
  only the memory has. Reads and navigation run at once.
- Privacy: kept answers belong to one account. They are wiped when the session ends (sign-out, or a
  session the backend no longer knows) and when another account signs in on the device. Since
  25 Dec 2026 they are drawn before the session answers (2026-12-25-presumed-session.md), so a
  session that ended elsewhere shows them for a moment before sign-in. A kept
  answer this version can no longer parse is ignored. At most 28 answers, each under 400 KB.
- Departures from native: native keeps a trimmed copy of the rows it draws; web keeps the wire
  answer and parses it at the edge like a live one, so one mechanism serves every screen.
- Consequence: a repeat open draws the person's own screen as soon as the session and the screen's
  code are in, instead of after the token, the socket and the reads (on a phone, most of a second).
  Tests: `src/backend/memory.test.ts`, and the runner's wait in `src/actions/runner.test.ts`.
- Also a sign-in hint (24 Dec 2026): a same-origin session is an HttpOnly cookie script cannot read,
  so an index with an `owner` tells `auth.ts` this device is probably signed in, and the Convex token
  is asked for beside the session read (`rememberedAccount`, `asksTokenEarly`). A change to the index
  format or to when it is wiped changes that hint too.
