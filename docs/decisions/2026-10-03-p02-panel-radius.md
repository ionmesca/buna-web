# Plus panel radius is 28 (native), not 20 (scout)

- Date: 2026-10-03 (P0.2)
- Context: The token scout listed the plus panel radius as 20. Native `PlusPanelMetrics.panelRadius` is
  `card (16) + tileGap (12)` = 28.
- Decision: Native wins: `--radius-panel` is 28, generated from the native metrics, and `rounded-xl` aliases it.
- Consequence: The shell's plus panel uses `rounded-panel`.
