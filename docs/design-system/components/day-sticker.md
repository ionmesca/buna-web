# DaySticker

**Purpose.** A day of the week as a sticker of the b, each day in its own colour. The strip of the coming
evenings beside the Plan, and what holds the prints of the dishes cooked most. Web only until native follows.

**Props/data.** `weekday`, Sunday 0 to Saturday 6. `state`: what the evening holds. Without it, a plain
sticker with no name. Its size comes from `className`; the height follows.

**States.** Planned: the day's whole colour, a white cut edge and a soft shadow. Suggested: a third of the
colour, no edge. Empty: the b in the muted ground. Cooked: a tick in place of the name.

**Motion.** None of its own but the colour, which changes with the state.

**Accessibility.** Hidden: the button around it says the day, the meal and its state in words.

**Path.** `src/design-system/components/DaySticker.tsx` (story beside it). The names are outlines in
`src/design-system/art/day-names.art.ts`; the colours are the `day-*` tokens.
