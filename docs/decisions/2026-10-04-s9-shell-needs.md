# What the shell and Chat need from voice

- Date: 2026-10-04 (S9)
- Context: Voice starts in place from "+" (UX decision 2026-07-26), the pill lives only in Chat,
  and a reply capsule shows elsewhere. P1 owns the shell; S8 owns Chat.
- Decision: Voice exports, each lazy behind its own Suspense, `VoiceHost` (the shell's slot: binds
  the controller, renders the consent sheet and the off-Chat capsule), `VoiceFace` (the "+"
  circle's live face, phone 56 px and sidebar 30 px) and `VoicePill` (for Chat). P1 added the
  VoiceHost slot, the long-press on "+" (`talk_to_buna`), the live tap that opens Chat and the
  "Voice is live, open Chat" label (docs/decisions/2026-10-04-p1b-plus-circle-and-voice-host.md).
  The capsule also carries what must not be missed off Chat: a failed or unavailable start (with
  Try again when trying helps) and "Call ended when Buna went to the background".
- Consequence: S8 places `VoicePill` in Chat's composer row while `useVoiceStatus().state` is not
  `idle`, and gives the "+" sheet's Ask field a "Talk to Buna" button that runs `talk_to_buna`
  (native keeps the voice door beside the Ask field, not as a room tile, so no `plusTile`). Words
  the voice heard but no request carried are not yet handed to the chat draft (native
  `onHandBack`); that needs S8's draft action. Native shows a red glyph on the circle when a call
  failed; the web shell draws the face only while live or connecting, so the failure shows in the
  capsule instead.
