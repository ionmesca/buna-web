# TopBarPill

**Purpose.** The one top-right chrome unit. Native `TopBarControlPill`.

**Props/data.** `aria-label` (the group's name), `children` (one to three `<IconButton register="chrome">`;
more belong in the ⋯ drawer, and a dev build logs an error), `className`.

**States.** A glass capsule (`material-chrome`; solid card under reduced transparency) at `--bar-secondary`
(44 px), `xs` inset, `shadow-detached` + hairline + top light. The pill never reacts; each button presses with
its own wash, inset 4 px (`--wash-inset`).

**Actions.** Those of its buttons.

**Accessibility.** A named `fieldset` group; each button carries its own name; 44 px targets.

**Path.** `src/design-system/components/TopBarPill.tsx`.

**Web-transfer notes.** Native's terminal account disk (a full-height avatar flush with the trailing cap) is not
built here; the host adds it as the last child once an avatar component exists.
