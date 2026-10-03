# The whole planned stack is installed at scaffold time

- Date: 2026-10-03 (P0.1)
- Context: P0.2 (design system) and P0.3 (data and action layers) start in parallel. Two packages adding
  dependencies at once would both rewrite `bun.lock`.
- Decision: P0.1 installs every runtime and tool dependency the plan names, at exact versions:
  React 19.3, TanStack Router, Zod, `convex`, `better-auth` 1.6.23 and `@convex-dev/better-auth` 0.12.3
  (pinned to the backend), `motion`, `cmdk`, Base UI, Phosphor (`@phosphor-icons/core` 2.1.1 for icon
  generation), Tailwind 4, Biome, Vitest, Playwright, Storybook, dependency-cruiser, Bun types.
  The template's ESLint, Prettier and Fontsource Figtree packages were removed (Biome is the one linter;
  fonts are self-hosted from the native files because Fontsource drops glyphs the app uses).
- Consequence: Most packages never need a `deps:` commit. Anything else still goes through one, and
  `scripts/check-budgets.ts` refuses version ranges and banned libraries.
