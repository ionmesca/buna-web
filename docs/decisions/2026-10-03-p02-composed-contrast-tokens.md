# Failing native pairs get composed web tokens; the native values stay exact

- Date: 2026-10-03 (P0.2)
- Context: Eight native pairs miss WCAG AA on the web (listed with measured ratios in
  `src/design-system/tokens/contrast-pairs.ts` › `KNOWN_FAILS`), e.g. `status-error` text on the dark card
  (4.01) and white numerals on dark `status-attention` (3.88).
- Decision: Native colours are copied exactly. Text uses composed tokens instead: `error-ink` =
  `status-error` mixed with `label-primary` (85% light, 65% dark), and `attention-solid` = native light
  `StatusAttention`, held constant in both themes for badge fills. Every must-pass pair is asserted at its
  threshold in both themes (unit, from token values) and measured from rendered CSS (Storybook
  Foundations/Contrast). Known fails are pinned at their ratio so a native change is noticed.
- Consequence: Screens use `text-error-ink` for error text, `bg-attention-solid` for count badges, and never
  `status-error` or `status-attention` as small text. `action-affirmative` as text on dark grounds is a known
  fail: use it for fills and glyphs only.
