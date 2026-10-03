# Known limits of the fake backend and paging

- Date: 2026-10-04 (P0.3)
- Context: The fake must be honest enough for tests and the demo without copying Convex.
- Decision: (1) An optimistic update runs once, against the data it saw then; Convex re-runs it when
  newer results arrive. (2) Paged reads chain pages by cursor; when a live change moves where a page
  ends, the pages after it restart from the new boundary and refill to the number asked for
  (dedupe by id covers the moment in between). (3) The clock seam is `after(ms, fn)` returning a cancel function, not
  setTimeout/clearTimeout. (4) Fake handlers live in `src/backend/fake/handlers/<domain>.ts`; a
  missing one throws `FakeHandlerMissing: <name>`. (5) A config.js deployment never borrows the
  build's site URL: the URL pair comes from one source.
- Consequence: Tests that depend on re-run optimistic updates belong on the local backend
  (contract tests). The contract tests were written but not run against B1's local backend tonight,
  to avoid writing to its seeded or pristine lanes; they skip with a reason when no local test
  account is exported.
