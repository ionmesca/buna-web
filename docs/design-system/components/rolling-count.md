# RollingCount

**Purpose.** A count that changes under the eye. Native `.contentTransition(.numericText())`.

**Props/data.** `value`, `className`.

**States.** Still, rolling. Tabular figures, so the words around it do not move.

**Motion.** Only the digits that differ roll: up for more, down for less, `--dur-snappy-selection`, `ease-snappy`. The
first paint does not. Reduced motion: the digit changes in place.

**Actions.** None.

**Accessibility.** The outgoing digit is drawn by CSS, so the text on the page is always the count as it is. Put the
spoken words on the control or heading around it. It announces nothing.

**Path.** `src/design-system/components/RollingCount.tsx`, `.roll` in `styles/recipes.css`. Stories:
`Components/RollingCount`.

**Web-transfer notes.** For counts people watch change (a section, Clear). A `CountBadge` keeps its own way.
