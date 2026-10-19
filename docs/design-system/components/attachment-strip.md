# AttachmentStrip

**Purpose.** The files a message carries before it is sent: a row of small thumbnails above the
composer, each with a ✕, and a dashed add tile while there is room. Evidence for the message, never
the subject of the screen. Native `AttachmentStrip`.

**Props/data.** `items` (`{ id, src }`, a small preview), `onRemove?(id)` (leave out for a strip that
can't change), `add?` (`{ label, onAdd }`, the dashed tile), `className`. The caller owns the caps and
any refusal line under it.

**States.** One or more photos · photos with room for more (add tile) · add tile only (armed, nothing
chosen yet) · empty.

**Motion.** None of its own: a tile's photo fades in (`FadeImage`); the ✕ and the add tile take the
standard press (`--press-scale`, `--press-opacity`), instant under reduced motion.

**Actions.** ✕ removes that photo; the add tile opens the picker. Neither sends anything.

**Accessibility.** A list named "Attached"; each photo is "Photo N of M" and its ✕ "Remove photo N of
M". The ✕ is a 19 px badge whose hit area reaches past 44 px.

**Path.** `src/design-system/components/AttachmentStrip.tsx` (stories beside it).

**Web-transfer notes.** Tiles are 64 px with the row radius; the ✕ overhangs the tile's corner, so
the strip keeps a little padding above and to the right. Chat uses it for one photo
(`src/domains/chat/ui/ComposerPhoto.tsx`).
