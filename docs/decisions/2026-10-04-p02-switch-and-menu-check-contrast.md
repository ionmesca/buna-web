# Off switches get a placeholder ring; menu checks are ink, not green

- Date: 2026-10-04 (P0.2, Astra review)
- Context: The native off track (separator fill) is 1.43:1 against a card, and a green check on a
  highlighted (muted) menu row is 2.64:1 in dark. WCAG 1.4.11 asks 3:1 for a control's boundary and
  state glyphs.
- Decision: The off switch keeps the native fill inside a 1px `placeholder` ring (4.5:1 or more on
  every ground, now a must-pass pair). Menu checkbox and radio indicators use `label-primary`.
- Consequence: A small, deliberate departure from the native look, logged for the web rebuild. The on
  state and the rest of the menu are unchanged.
