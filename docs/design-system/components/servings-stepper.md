# ServingsStepper

**Purpose.** Minus and plus round a count in one capsule. Native `servesStepper` and `InlineStepper`. The
Read page, the recipe editor and Settings' Default servings use it.

**Props/data.** `fewer` and `more` (whether there is a count that way), `onStep(1 | -1)`, `aria-label?`
(names the group; default "Servings"), `className?`, `end?` (one more control in the capsule: the Read page's
units), and the count itself as `children`.

**States.** A side with nowhere to go is disabled. With no count yet, show "Not set" in `placeholder` ink on
an outlined capsule (`bg-transparent shadow-hairline`: that ink is too faint on `muted`), minus off, and
let the first plus start at 4.

**Path.** `src/design-system/components/ServingsStepper.tsx`.
