# The + circle holds to talk, and Voice's host sits beside every signed-in page

- Date: 2026-10-04 (P1 follow-up for S9)
- Context: Native's orb: a tap opens the + sheet, a long press starts a call, and while a call is
  live the orb wears Voice's face and a tap opens Chat (OrbReading). Voice needs one host that
  binds the call controller and shows consent and replies away from Chat.
- Decision: `src/shell/plus-press.ts` is the one rule for the phone circle and the desktop sidebar
  +: holding 450 ms runs `talk_to_buna {}` and that press's click is swallowed; Enter or Space is
  never swallowed and opens the sheet as a keyboard source; while `useVoiceStatus()` is live or
  connecting a tap runs `open_ask { open: true }` and the button is named "Voice is live, open
  Chat". Both + buttons show the `VoiceFace` slot during a call. No motion is added, so reduced
  motion changes nothing. The `VoiceHost` slot renders once inside the session gate, on framed and
  cover pages alike (one gate element, so a call survives opening Cook), with `chatOnScreen` and
  `plusOpen` from the shell's UI store.
- Consequence: Until S9 registers `talk_to_buna`, a long press asks for an unknown action and
  quietly does nothing. The live-call tap and the face are unit-tested only; S9's spec covers them
  on screen once its status is real.
