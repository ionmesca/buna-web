# WorkingArc

**Purpose.** Something is being worked on, for a mark or a tile too small for a picture: an import's
badge, a row's end slot, a photo on its way. Native `ImportSpinnerArc`.

**Props/data.** `className` (size, border width). It takes the text colour around it.

**States.** One: working. Its host removes it when the work ends.

**Motion.** Turns; a still arc under reduced motion.

**Accessibility.** Hidden: the host says what is happening (its words, or `aria-busy`).

**Path.** `src/design-system/components/WorkingArc.tsx` (story beside it).
