# Production builds ship source maps

- Date: 2026-10-03 (P0.1)
- Context: `check-dist` must prove that no fake adapter, fixture or test code ships, and that Cook,
  Chat, Voice, Settings and Onboarding are not in the first chunk. Minified JS hides module names.
- Decision: `build.sourcemap` is on. `scripts/check-dist.ts` reads each chunk's map `sources` to see
  which modules it holds, scans JS and HTML for test hooks, and scans everything (maps included) for the
  canary values planted in `.env.test`.
- Consequence: Source maps are public on any deployment. The app is open source, so this exposes
  nothing new and makes production errors readable.
