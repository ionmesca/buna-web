# CountBadge

**Purpose.** How many things are waiting for you: on the Imports card, beside a tab. Native `NotificationBadge`.

**Props/data.** `count: number | undefined`, `className` (placement).

**States.** Nothing at zero. Otherwise `attention-solid` with `ink-on-solid`, `micro` type, at least 18 by 18.
Never red: a count is something to look at, not a failure.

**Accessibility.** Read as part of its host's name. A host that puts it after a label adds the pause
("Upcoming, 3", SegmentedTabs).

**Path.** `src/design-system/components/CountBadge.tsx`.
