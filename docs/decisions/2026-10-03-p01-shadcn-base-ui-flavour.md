# shadcn's Base UI flavour is available; aliases point into the design system

- Date: 2026-10-03 (P0.1)
- Context: Owner ruling 6 wants shadcn/ui in its Base UI flavour, with a hand-wrapped fallback if the
  CLI could not provide it.
- Decision: The CLI (shadcn 4.21.1, the latest) offers `--base base`. The repo was created with
  `shadcn init --template vite --base base` and the Base, Phosphor, Figtree preset; `components.json` has
  style `base-nova`. Its aliases now point into `src/design-system` (`ui` = `@/design-system/primitives`,
  `utils` = `@/design-system/cn`, `hooks` = `@/design-system/hooks`, CSS = `src/design-system/styles/app.css`),
  confirmed with `shadcn info --json` and `shadcn add button dialog toast --dry-run` (files land in
  `src/design-system/primitives/`, imports come from `@base-ui/react/<part>`). No hand-wrap fallback is
  needed. The template's stock button, theme provider, demo app and the stock `:root`/`.dark` oklch
  colour blocks were removed, so nothing stock survives into P0.2.
- Consequence: P0.2 adds primitives with the CLI. Their Phosphor imports trip the Biome rule that keeps
  Phosphor inside `src/design-system/icons`, on purpose: each primitive's icons are rewritten to
  `<Icon>` as part of its restyle. `shadcn info` now reports fallback preset values because the stock
  theme CSS is gone; that is expected and harmless.
