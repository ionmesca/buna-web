# Web v1 releases

`main` only fast-forwards to a reviewed commit on `release/web-v1`. Each promotion is recorded here:
the commit, what it holds, the checks that passed on it and the review that cleared it.

## 1. Scaffold, rails and agent docs (P0.1)

- Date: 2026-10-04
- `main` fast-forwarded from `84ca98e` to `f813c97`.
- Holds: `1780f9a` (scaffold), `6032d13`, `339bd4c` and `f813c97` (review fixes).

### Checks on f813c97

| Check | Result |
| --- | --- |
| `bun run check` | exit 0: Biome, `tsc -b`, dependency-cruiser, budgets, boundaries, stories, copy, generated drift (1 generator), leak-scan (117 files), 50 unit tests |
| `bun run check-dist` | ok (maps carry no source text) |
| `bun run storybook --smoke-test --ci` | passed (no stories yet) |
| `bun run test:e2e` | 2 passed: the app boots to a blank page on desktop Chromium and iPhone WebKit |
| `bun run dev` | serves the blank page (the e2e web server) |

### Review

gpt-6-astra, read-only, four rounds:

1. `1780f9a`: do not promote. 2 P0 (the Convex guard could be bypassed by a deploy key in the
   backend's env files; env files and credentials were committable), 9 P1, 2 P2. Fixed in `6032d13`.
2. `6032d13`: do not promote. The guard still missed dotenv's `NAME: value` form and verified its
   target after some writes; three checks had false positives. Fixed in `339bd4c`.
3. `339bd4c`: do not promote. `--deployment=<name>` reached the CLI; one destructuring false positive;
   one scan edge. Fixed in `f813c97`.
4. `f813c97`: promote.
