# Each generation input carries its own provenance

- Date: 2026-10-04 (P0.3)
- Context: Plan 1.3 asks for one `inputs/SOURCES.json` listing every input's source repo, commit and
  hash. P0.2 writes its own inputs (native tokens, icons) in parallel, so one shared file would be an
  add/add conflict at merge.
- Decision: `inputs/function-spec.json` and `inputs/mcp-catalog.json` each carry `source` (repo,
  branch, commit, and `uncommittedChanges` when the backend tree was dirty) and the `sha256` of their
  content. `bun run inputs:refresh` (maintainer only) rewrites both from the local backend through
  `scripts/lib/convex-guard.sh` and refuses any URL but `http://127.0.0.1:3210`.
- Consequence: Provenance is per file. If the Lead wants one index, it can be generated from these
  fields at G0. The current inputs were exported while B1's backend tree had uncommitted changes
  (recorded as `uncommittedChanges: true`); re-run `inputs:refresh` once B1 commits.
