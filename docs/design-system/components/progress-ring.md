# ProgressRing

**Purpose.** The one check indicator on the Shopping list: a line's own check (`row`) and a section's share
(`section`). Native `ProgressRing`. Also the count of a checklist's steps (`steps`: Set up this Buna).

**Props/data.** `done`, `total`, `scale: "row" | "section" | "steps"`, `fit: "slot" | "icon"`, `label?`
(names it as a progressbar), `className`.

**States.** Empty: 2 px outline. Partial: the same outline with a neutral `action-quiet` arc from 12 o'clock.
Complete: the one green disc (`status-success`) with a white check, at 80% (row) or 50% (section). Section also
lightens its track to 45%. Steps draws a `status-success` arc on a `divider` track and a full-strength disc, so
a part-done count reads at a glance (the quiet section arc read as empty there, in dark mode most of all).
Fit `slot` (default): a 28 px circle centred in a 44 px slot. Fit `icon`: the ring fills an icon's box
(`--icon-sm`, or the size `className` gives it) with a heavier stroke, for a row that lines up with icon rows
(the sidebar's setup pill, the Plan card's header over its checks).

**Actions.** None of its own; hosts wrap it in their button.

**Motion.** All CSS transitions on stable nodes, so a re-tap retargets: arc `stroke-dashoffset` over
`--dur-spring-progress` with `ease-progress`; disc fades 200 ms ease-out; check scales from `--enter-scale-badge`
with opacity on the snappy curve. Reduced motion: 150 ms fades, no scale.

**Accessibility.** With `label`: `role="progressbar"`, value text "3 of 8". Without: `aria-hidden`, because the
row or the count beside it already speaks (native rule: never sixteen redundant announcements).

**Path.** `src/design-system/components/ProgressRing.tsx`.

**Web-transfer notes.** Port both weights; one weight makes a finished section read as one more ticked item.
