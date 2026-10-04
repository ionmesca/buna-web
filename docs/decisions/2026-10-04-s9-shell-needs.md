# What the shell and Chat need from voice

- Date: 2026-10-04 (S9)
- Context: Voice starts in place from "+" (UX decision 2026-07-26), the pill lives only in Chat,
  and a reply capsule shows elsewhere. P1 owns the shell; S8 owns Chat.
- Decision: Voice exports, lazily, `VoiceHost` (mount once in the shell: binds the controller and
  renders the consent sheet and the reply capsule), `VoiceFace` (fills `ShellSlots.VoiceFace`, the
  live "+" circle) and `VoicePill` (for Chat's composer row). A long-press on "+" runs the
  `talk_to_buna` action; the "+" sheet's "Talk to Buna" tile runs the same action. All three
  render nothing while voice is off.
- Consequence: P1 needs a mount point for `VoiceHost` and the long-press on "+"; S8 places
  `VoicePill` in Chat. Until then voice is reachable only by deep link in e2e.
