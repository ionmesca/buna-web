# Design system

Everything visual comes from `src/design-system`. Tokens are generated from the native app
(`bun run tokens:refresh`, ADR 0008); components follow their native counterparts, with one contract
each in `components/`. The logo, its colours and what it may do are in `brand.md`. Browse it all with `bun run storybook` (Foundations first).

## Import paths

| What | Import |
|---|---|
| Class merging | `import { cn } from "@/design-system/cn"` (knows every Buna token name) |
| Icons | `import { Icon } from "@/design-system/icons/Icon"`, names typed as `IconName` |
| Primitives (UI SDK, in Buna's look) | `@/design-system/primitives/<file>`: button, dialog, drawer, popover, menu, tooltip, input, textarea, tabs, switch, checkbox |
| Components | `@/design-system/components/<Name>`: AckBar, AdaptiveMenu, AppliedFilters, Avatar, BunaLoader, BunaMark, ChangeHighlight, Chip, ConfirmDialog, CountBadge, DishPlate, Doodle, EditorCard, EmptyState, FadeImage, FilterDrawer, IconButton, IngredientThumb, InputDrawer, LayoutSwitch, LineRows, ListMotion, NameTips (once), PhotoBand, PlusTile, PointerMenu, ProgressRing, ReceiptStrip, RollingCount, ScrollBar, SegmentedTabs, ServingsStepper, Skeleton, StepNumber, StillLife, SwipeRow, Thumb, TipNote, TitleAndServes, Toast (`Toaster` once, then `showToast`) |
| Motion in JS | `import { spring, settleMs, useReducedMotion } from "@/design-system/motion"` |
| Theme and density | `import { applyTheme, applyDensity } from "@/design-system/theme"` |
| Token values in TS | `import { colors, spacing, radius, durations, … } from "@/design-system/tokens/tokens.gen"` |

## Token API (Tailwind classes)

- **Colour roles:** `bg-*`, `text-*`, `border-*` with the role names in Foundations/Colors
  (`bg-background`, `bg-card`, `text-label-primary`, `text-label-secondary`, `bg-action-affirmative`,
  `text-error-ink`, …). Themes flip by themselves; never write `dark:` or a raw colour.
- **Type:** one class per role sets size, line height, tracking and weight: `text-title`,
  `text-heading` (what a card is about, a figure), `text-row-title`, `text-body`, `text-tab`, `text-subtitle`, `text-subtitle-strong`, `text-group-label`,
  `text-footnote`, `text-caption`, `text-diff` (with `font-mono`), `text-display`, `text-reading`
  (steps and tips: body on the phone, 16/24 on the desktop), `text-micro`. The desktop
  frame sets `data-density="compact"`; screens never size type by hand. Long reading adds `leading-prose`.
- **Spacing:** the native steps `xs 4`, `sm 8`, `md 12`, `row-gap 14`, `lg 16`, `xl 20`, `xxl 24` for
  `p-*`, `m-*`, `gap-*`, `inset-*`, `h-*`, `size-*`; any multiple of 4px as `p-3` and so on. `w-`, `max-w-`,
  `min-w-` and `basis-` with `xs`…`xl` are the stock container widths (20 to 36rem).
- **Radii:** `rounded-xs 4`, `rounded-chip 8`, `rounded-row 12`, `rounded-card 16`, `rounded-panel 28`,
  `rounded-capsule`.
- **Elevation:** `shadow-hairline` (resting), `shadow-bar`, `shadow-detached`, `shadow-card-lift`,
  `shadow-pop`, `shadow-top-light` (dark only). Materials: `material-chrome`, `material-sheet`.
- **Recipes** (`styles/recipes.css`, plain classes; any utility on the same element wins): `press-row` for
  a full-width row (dims under the press, a wash under a pointer), `press-scale` for a card, chip or small
  control (0.96), `hover-wash` (a wash over the ground a thing has, never instead of it), `card-surface`
  (the one card: fill, hairline, top light in dark), `shimmer` (the loading sheen). Never write
  `active:bg-*` or a hand-made press. A row whose link is inside it marks the link `data-row-body`.
- **Motion:** springs as `duration-(--dur-snappy-<name>) ease-snappy` and
  `duration-(--dur-spring-progress) ease-progress`; native durations `--dur-press`, `--dur-color`,
  `--dur-expand`, …; web overlays `--dur-popover`, `--dur-dialog`, `--dur-sheet` with `ease-enter` /
  `ease-drawer`; distances `--rise-*`, `--pop-scale`. All of them collapse under reduced motion.
  A list whose rows come, go or change places is a `ListMotion`; no screen animates a row by hand.
  `scripts/check-motion.ts` rejects stray curves, `transition-all`, `ease-in` and scale from 0.
- **Layout:** `--sidebar-width` (`-narrow`), `--header-height`, `--list-row-height`, `--band-height`, `--nav-item-height`, `--icon-button`, `--text-button`, `--ask-panel-width`, `--touch-target`, `--measure-prose` and the breakpoints
  `desktop` (700), `desktop-wide` (900), `split` (1000), `ask-docked` (1100).

## Rules the checks enforce

- No stock shadcn colours, `.dark`, `dark:`, oklch, lucide or raw colours outside the token sources
  (`scripts/tokens/no-stock-styles.test.ts`).
- Phosphor only inside `src/design-system/icons` (dependency-cruiser).
- Every `.tsx` in the design system has a story; stories run as tests with axe (`bun run check:ds`).
- Visual baselines for stories tagged `visual`: `bun run test:visual`.
