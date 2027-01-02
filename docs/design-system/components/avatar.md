# Avatar

**Purpose.** A person's disc: their photo, else one of Buna's own animals or faces. Native `Avatar`
(SettingsAtoms).

**Props/data.** `name`, `photo?` (the picture their sign-in provider serves), `picture?` (one of
`src/design-system/art/people.ts`, by name), `size` (px, or a CSS length; default 40), `className?`. The
backend says which picture a member goes by (`picture` in the members list and in `users:getCurrentUser`), so
pass it wherever the photo goes. For the person signed in, `useSignedInPerson` (Settings) gives the name and
both; in the shell use `AccountAvatar`, which asks it. Without a name they go by the first part of their
email, as in the members list.

**States.** The photo, else the picture, also when the photo fails. The initial on `monogram-wash` only while
one of them loads, and for a household or somebody who isn't a member; the face glyph on `muted` while nobody
is known. Both fade in as every image does.

**Accessibility.** Hidden from assistive tech: the name beside it, or the link around it, says who it is.

**Privacy.** The photo comes from another host, so it is asked for with `referrerpolicy="no-referrer"`.

**Path.** `src/design-system/components/Avatar.tsx`.
