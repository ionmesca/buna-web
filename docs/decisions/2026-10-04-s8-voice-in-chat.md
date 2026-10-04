# Voice in Chat: the pill on the composer, words back to the draft, the note above the field

- Date: 2026-10-04 (S8, Chat and Ask, after S9 merged)
- Context: S9 ships the call (`VoicePill` for Chat, `VoiceHost` in the shell, a capsule above the
  tab bar off Chat). Native's ask pill is one element: the composer and the call's face. The plan's
  composer slot reads Stop > Send > Mute > voice. Native hands words a call heard but no request
  carried back to the composer (`preserveDraft`). In Chat the capsule shows only the note about a
  call that ended in the background, and on a phone it sat over the composer.
- Decision:
  - While a call is up (any voice state but idle), `VoicePill` sits directly on the composer in all
    three frames (room, desktop panel, phone sheet). Mute and ✕ ride on the pill, so the slot does
    not draw a second Mute, and Talk to Buna steps aside (one call at a time). The slot reads Stop >
    Send > Talk to Buna, with Mute one row up on the pill.
  - The "+" field's Talk to Buna runs `talk_to_buna`, then closes the "+" sheet (native closes the
    menu, then starts voice in place).
  - Words handed back join the shared draft after anything already typed, rather than replacing it
    (native replaces; on the web a person may have typed before the call). The chat interface
    exports `handBackToDraft`, which loads the draft lazily; `src/app/slots.ts` gives it to
    `VoiceHost` as `onHandBack`, and `VoiceHost` passes it to `bindVoice` (a two-line S9 edit).
  - Chat publishes how far its composer reaches up the viewport as `--chat-composer-clear` on the
    root element while it is mounted. S9's capsule sits at the higher of its own place and that
    clearance plus `md`, on the phone and the desktop alike (a one-line S9 edit).
- Consequence: S9 keeps both edits if it reworks the host or the capsule. Any surface that floats a
  fixed element over Chat reads `--chat-composer-clear` the same way. For the web rebuild: the pill
  and the composer are two stacked rows here, not native's one morphing element; the behaviour
  (one call at a time, Mute on the pill, words back to the draft) is the same.
