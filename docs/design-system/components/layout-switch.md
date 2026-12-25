# LayoutSwitch

**Purpose.** List or Grid, for Plan and the Library.

**Props/data.** `value: "list" | "grid"`, `onValueChange`, `className?`.

**States.** The shown layout is pressed on a card face, its glyph filled; the other takes the hover wash.
The track is 44 tall on the phone, level with the search field beside it.

**Accessibility.** A `fieldset` named Layout, two toggles with `aria-pressed`; each names itself (NameTips).

**Path.** `src/design-system/components/LayoutSwitch.tsx`.
