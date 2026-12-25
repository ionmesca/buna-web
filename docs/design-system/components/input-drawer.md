# InputDrawer

**Purpose.** The one form sheet: add an item, name a collection, import a recipe, make a token. Native
`InputDrawer.swift`.

**Props/data.** `title`, `description`, `fields` (`InputDrawerField`s, the rows of one card), `children`
(what the form holds besides: a notice, a choice), `action` (the verb), `tone: "affirmative" | "ordinary"`,
`ready`, `onSubmit`, `more` (quiet ways into another form), `size`, `open`, `onOpenChange`.
A field takes `label`, `value`, `onValueChange`, `rows` for several lines, and `problem`.

**States.**
- Fields sit on one card, split by a hairline, each under its small label.
- One main button (`size="block"`), dimmed until `ready`.
- A problem is one line under its field, which gets the error line.
- `tone="ordinary"` when the button commits nothing ("Done").

**Actions.** Enter in a one-line field sends the form once it is ready. ✕, Esc, a swipe down or a tap outside
closes it.

**Accessibility.** The first field takes focus. Its label is the visible one, and its problem is its
description. The button stays outside the scrolling part, so the software keyboard never covers it.

**Path.** `src/design-system/components/InputDrawer.tsx`, on `primitives/drawer.tsx`. Stories:
`Components/InputDrawer`.
