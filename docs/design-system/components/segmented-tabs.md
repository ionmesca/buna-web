# SegmentedTabs

**Purpose.** The in-content switch at the top of a screen (Plan / History, Groceries / Pantry) and the
settings-sized segmented control. Native `SplitTabBar` and `AppSegmented`.

**Props/data.** `items: { value, label, badge? }[]`, `value`, `onValueChange`, `aria-label` (the tab list's name),
`variant: "tabs" | "segmented" | "room"`, optional `children` (`SegmentedTabsPanel value=…`), `className`.

**States.** `tabs`: active label `label-primary` under a sliding `muted` capsule, inactive `label-secondary`.
`segmented`: equal cells on a `muted` track, the active one on `thumb-surface` (the card's edge; in dark its
fill is lighter than the track). `room`: the same track, the width of a phone's page and 52 px tall, for the
switch pinned under a room's name. A badge > 0 shows an attention count beside the label.

**Actions.** The words take the press (0.96), never the tab: the pill is measured as it slides. Click a tab, or arrow keys (selection follows focus). The pill is UI SDK's
`Tabs.Indicator`: it slides in CSS on `ease-snappy`, inside the list, so a pinned row scrolls nothing under it.
A keyboard change jumps it, because keys are frequent; so does reduced motion.

**Accessibility.** UI SDK Tabs: `tablist`/`tab`/`tabpanel`, roving focus, `aria-selected`. The badge is read
as part of the tab name ("Needs review, 3").

**Path.** `src/design-system/components/SegmentedTabs.tsx` (`SegmentedTabs`, `SegmentedTabsPanel`).

**Web-transfer notes.** Native's active-tab accessory slot (Plan's filter funnel, Shopping's group-by) is
not built: a button inside a `tablist` is invalid ARIA. Hosts place that control beside the tabs, in the same `PinnedRow`.
