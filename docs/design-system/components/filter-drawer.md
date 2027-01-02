# FilterDrawer

**Purpose.** The one filter, for the Plan and the Library (native FilterDrawer): the funnel, and what it
opens. A sheet from the thumb on the phone, a popover under the funnel on the desktop, with the same rows.

**Props/data.** `groups` (each a `title` and `options` with `id`, `label` and `icon`, or `mark` for what a chip
starts with; `chips` makes a short group chips too; pass only what the page holds, an empty group is left out), `selected`, `onToggle`, `onClear`, `className?` (the funnel's ground, where it
stands beside a filled search field).

**States.**
- The funnel is quiet until something is chosen, then filled.
- Each group is a card of icon rows. A chosen row takes the `muted` ground and the green check.
- More than eight options in a group (a household's own tags) are chips instead, and so is every group of
  the Library's filter.
- Chips that start with a picture stand in equal columns, as many as the text has room for (two on a phone, one
  at the largest text), so the pictures line up and are found before a word is read. Chips of bare words flow.
- Clear stands beside the ✕ only while something is chosen.
- The sheet covers at most two thirds of the phone, so the results can be seen changing behind it. The
  header stays and the groups scroll.

**What lines up.** A name over a card of rows stands over the words inside the card. A name over loose chips
shares the chips' left edge, and where every group is chips that edge is the page's own (20), also for the title.
A name is 8 from its chips, chips are 8 apart, and the next group is 24 away: what belongs together is nearer.

**Actions.** It stays open while you choose, and each choice applies at once. Within a group the choices
add up; between groups they narrow.

**Accessibility.** The funnel is named "Filters", or "Filters, 2 applied". Rows and chips carry
`aria-pressed`. Up and Down walk the choices and go round; Tab still works. When Clear goes away, focus stays in
the sheet. Esc closes it and focus returns to the funnel.

**Path.** `src/design-system/components/FilterDrawer.tsx`, its choices `FilterChoices.tsx`. Stories: `Components/FilterDrawer`.
