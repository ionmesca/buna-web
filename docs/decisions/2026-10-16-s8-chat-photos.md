# A photo in Chat: one per message, asked about in words, sent through the chat seam

- Date: 2026-10-16 (S8, BUN-524)
- Context: Native shipped food photos in Chat (native `docs/ux-decisions/2026-08-31-food-vision-attachments.md`,
  `Screens/Agent/AgentChatAttachments.swift`, `Components/AttachmentStrip.swift`): the Ask + has two
  doors, Import a recipe and Ask about a photo; Chat takes one photo per message; a photo is
  evidence, never permission; Shopping's Check receipt is the same door. The backend contract was
  already complete: `agent/chatAttachments:reserveUpload`, the CORS-enabled byte routes
  `/agent/chat/attachments/upload` and `/agent/chat/attachments/preview`, `attachmentSessionIds` on
  `/agent/chat/stream`, and `attachments` on agent/chat:listMessages user rows. The web had none of it.
- Decision:
  - Same rules as native. The composer's + offers Ask about a photo and Import a recipe; one photo
    at a time sits above the field with its ✕; words are always required, so a photo is a question
    the person asks. The photo is re-encoded as a JPEG, at most 2,048 px on its longest edge,
    quality 0.8, at most 10 MB, before a byte leaves the page.
  - Photos travel in the chat seam (ADR 0004), not a sixth one: `ChatTransport.photos` uploads and
    loads them, live (`src/backend/chat-photos.ts`) or fake (`src/backend/fake/photos.ts`, so the
    demo and tests work under `VITE_FAKE_BACKEND=1`). The page never sees a storage id or URL; a
    saved photo loads through the private preview route with the bearer, uncached, and is shown
    only when its type and size match the saved row.
  - One request keeps one envelope until Buna takes it: Try again resends the same turn id with the
    same upload slot. A lost upload answer is probed on that slot and resent at most once, never
    re-reserved. Words changed after the bytes went up are a new question, so the photo has to be
    chosen again. The photo stays in the composer until Buna takes the turn, and can't be removed
    while it is on its way.
  - `ask_buna` takes an optional `photo` (the staged photo's id), so the composer, the palette and
    agents share one path. `ask_about_photo` ("Check a receipt", native's full label) is Shopping's
    Check receipt tile and a palette command: it opens Ask and arms the strip with a "Choose a
    photo" tile. The demo's scripted model answers a photo turn by reading it and changing nothing.
- Consequence, and where the web differs from native:
  - The picker is the browser's own file field (`accept="image/*"`). On a phone it offers the camera
    and the photo library itself, so there is no separate Take photo and Choose photo pair.
  - The + opens a small menu above the field on every width, not a drawer on the phone.
  - A browser opens its file picker only from a person's press. Check receipt opens it straight
    away while the press still counts; otherwise the armed strip's "Choose a photo" tile does.
  - The "+" sheet's field sends words only. Its photo glyph stages the photo for Chat and opens Ask,
    where the question is asked (native opens Chat when the bar has a photo pending).
  - Check receipt is a fixed fourth tile in Shopping on both tabs (tile order is static metadata,
    2026-10-04-s4-grouping-and-tiles.md). Native's per-tab order is still a gap.
  - The page's own preview of a sent photo stays in memory until Chat changes scope (sign-out,
    another person, another household), so the bubble never flickers between the local and the
    saved photo. That is at most one small preview per photo sent on the page.
  - Recipe Import from photos or a PDF on the web is still a gap; Chat points a PDF there.
