# Avatar

**Purpose.** A person's disc: their photo, or the initial of their name. Native `Avatar` (SettingsAtoms).

**Props/data.** `name`, `photo?` (the picture their sign-in provider serves), `size` (px, or a CSS length;
default 40), `className?`. For the person signed in, `useSignedInPerson` (Settings) gives
the name and photo; in the shell use `AccountAvatar`, which asks it. Without a name they go by the first part
of their email, as in the members list.

**States.** The initial on `monogram-wash` while the photo loads, when it fails and when there is none;
the face glyph on `muted` while nobody is known. The photo fades in as every image does.

**Accessibility.** Hidden from assistive tech: the name beside it, or the link around it, says who it is.

**Privacy.** The photo comes from another host, so it is asked for with `referrerpolicy="no-referrer"`.

**Path.** `src/design-system/components/Avatar.tsx`.
