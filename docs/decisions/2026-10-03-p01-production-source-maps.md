# Production builds ship source maps

- Date: 2026-10-03 (P0.1)
- Context: `check-dist` must prove that no fake adapter, fixture or test code ships, and that Cook,
  Chat, Voice, Settings and Onboarding are not in the first chunk. Minified JS hides module names.
- Decision: `build.sourcemap` is on, with `sourcemapExcludeSources`, so a map carries file names and
  mappings but not the source text. `scripts/check-dist.ts` reads each chunk's map `sources` to see which
  modules it holds, fails if a map embeds `sourcesContent`, scans JS, HTML and maps for test hooks, and
  scans everything for the canary values planted in `.env.test`.
- Consequence: Source maps are public on any deployment. The app is open source, so file names expose
  nothing new, and production stack traces stay readable. Debugging from a map alone needs the matching
  commit checked out.
