# Two type densities, prose leading 1.5, and two web-only roles

- Date: 2026-10-03 (P0.2)
- Context: Native sizes (17 pt body) are right on a phone and too large in a desktop frame (ADR 0014).
- Decision: `comfortable` is the native type scale exactly; `compact` (`[data-density="compact"]`, set by
  the desktop frame) is the desktop scale in `web-scale.ts` › `COMPACT_TYPE` (body 14/20, title 24/30).
  Each role is one utility (`text-body`, `text-row-title`, …) setting size, line height, tracking and
  weight. Long-form reading adds `leading-prose` (1.5) and a 65ch measure. Web-only roles: `text-display`
  (marketing-size title) and `text-micro` (11/14 badge numerals). Sizes scale with the iOS Dynamic Type
  base on Safari through `--type-unit`.
  Both densities are emitted explicitly, so a comfortable island works inside the compact frame. On touch
  (`pointer: coarse`), every role inside `input`, `textarea` and `select` floors at 16px so iOS never zooms.
  Breakpoints are rem (43.75, 56.25, 62.5, 68.75) like Tailwind's own, so `desktop:` always sorts after `sm:`.
- Consequence: Screens never set font sizes by hand; density is a layout decision, not a per-component prop.
