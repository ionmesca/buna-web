# BunaLoader

**Purpose.** Something is being worked on: an import's badge, a row's end slot, a photo on its way,
the bar that is still sending. The app's one loader; there is no other spinner. Native `BunaLoader`.

**Props/data.** `height` in CSS pixels (14 in a badge, 22 in a row, 32 alone on a page; never under
14) and `className`. Green on the page; on a colour or a photo the caller gives it that ground's ink.

**States.** One: working. Its host removes it when the work ends.

**Motion.** The b stays whole and still. A round line goes round in its belly in a second and a half,
longest halfway. The line is cut out, so it shows the ground. Reduced motion: the line stands still.

**Accessibility.** Hidden: the host says what is happening (its words, or `aria-busy`).

**Path.** `src/design-system/components/BunaLoader.tsx` (story beside it); the keyframes are in
`src/design-system/styles/recipes.css`.
