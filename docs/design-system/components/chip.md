# Chip

**Purpose.** A word-sized capsule: a filter, a day, a thing to keep off the table. Native `choiceChip`.

**Props/data.** `selected?` (a choice is a toggle, `aria-pressed`; leave it out for a chip that opens or
adds something), `size: "md"` (44 px, 32 with a mouse) `| "lg"` (a form's own question, always 44), `mark?` (a
small picture or drawing it starts with, 28 px, 24 with a mouse; an icon in it is in the secondary ink), plus any
`<button>` prop.

**States.** Resting on `muted`; chosen is `selection-solid` with `selection-on-solid` ink, everywhere;
a picture stays as it is, an icon turns white with the words.
`aria-disabled` in `label-secondary`. Beside a mark a long name takes a second line. Hover wash and 0.96 press from the recipes.

**Path.** `src/design-system/components/Chip.tsx`.
