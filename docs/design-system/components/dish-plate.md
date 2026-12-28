# DishPlate

**Purpose**: the face of a dish with no picture, or whose picture fails to load. A recipe without a
photo has a picture the backend drew from its ingredients, so this is the exception: a meal written
in by hand, a broken photo. It is the clean plate the Plan's table is set with, the same for every
dish. Never a logo, never a drawing of the dish (owner, 27 December 2026).

**Props/data**: `<DishPlate size? alt? className? />`. `size`: `thumb` (default frame 64 px,
`rounded-row`), `card` (4:3, `rounded-card`), `hero` (4:3, square corners); `className` overrides the
frame. `PlateArt` is the plate alone, for a frame that is already there (Thumb). `<DishFace imageUrl? drawn? />` is a dish's
picture at its largest, in the frame around it (the Read page, Cook's Done): the photo, the drawn picture
whole on its pale ground, or the plate.

**States**: one, always still. The plate is a cut-out with a soft shadow on `bg-muted`, so it needs
no dimming in dark.

**Accessibility**: decorative by default (`alt=""`); the title beside it names the dish.

**Assets**: `public/art/table/plate.webp`.

**Paths**: `src/design-system/components/DishPlate.tsx` (also `PlateArt`) and `FadeImage.tsx`
(`ImageFrame`, `FadeImage` and `PHOTO_WASH`, shared with every picture).
