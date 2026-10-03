# ProgressRing

**Purpose.** The one check indicator on the Shopping list: a line's own check (`row`) and a section's share
(`section`). Native `ProgressRing`.

**Props/data.** `done`, `total`, `scale: "row" | "section"`, `label?` (names it as a progressbar), `className`.

**States.** Empty: 2 px outline. Partial: the same outline with a neutral `action-quiet` arc from 12 o'clock.
Complete: the one green disc (`status-success`) with a white check, at 80% (row) or 50% (section). Section also
lightens its track to 45%. A 28 px circle centred in a 44 px slot, always.

**Actions.** None of its own; hosts wrap it in their button.

**Motion.** All CSS transitions on stable nodes, so a re-tap retargets: arc `stroke-dashoffset` over
`--dur-spring-progress` with `ease-progress`; disc fades 200 ms ease-out; check scales from `--enter-scale-badge`
with opacity on the snappy curve. Reduced motion: 150 ms fades, no scale.

**Accessibility.** With `label`: `role="progressbar"`, value text "3 of 8". Without: `aria-hidden`, because the
row or the count beside it already speaks (native rule: never sixteen redundant announcements).

**Path.** `src/design-system/components/ProgressRing.tsx`.

**Web-transfer notes.** Port both weights; one weight makes a finished section read as one more ticked item.
