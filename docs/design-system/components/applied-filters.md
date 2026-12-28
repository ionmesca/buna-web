# AppliedFilters

**Purpose.** What narrows a list right now, over the list: one chip for each filter, and Clear for all of them.
The Library has it on every window, the Plan on a phone.

**Props/data.** `filters: { id, label }[]`, `onRemove(id)`, `onClear()`.

**States.** Nothing at all while no filter applies. On a phone one line that scrolls from edge to edge; on the
desktop it wraps.

**Actions.** A chip takes its own filter off. Clear takes all of them.

**Accessibility.** A chip is a button named "Remove filter Dinner". 44 px targets under a finger. A chip
goes with its filter, so focus moves to the one that takes its place; from the last one, and from Clear, to
the switch over the list.

**Path.** `src/design-system/components/AppliedFilters.tsx`.

**Web-transfer notes.** Native `filterChips`.
