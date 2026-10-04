# Where web voice differs from native, on purpose

- Date: 2026-10-04 (S9)
- Context: The controller is a port of native LiveVoiceController. Some native parts have no
  web counterpart yet or would add risk the first web release does not need.
- Decision: (1) No thread hold: Chat does not pause its stream during a call. (2) No audio cues
  (start and end chimes). (3) No legacy-engine fallback: the server's `engine_realtime` answer
  reads as "not entitled", because web ships GPT-Live only. (4) A superseded call (another device
  took over) reads as the generic error. (5) Leaving the page reports usage with end reason
  `background` through a keepalive request; the backend watchdog closes a silent call at 45 s
  either way. (6) On a touch device a hidden page ends the call after 2 s with the note "Call
  ended when Buna went to the background"; a desktop keeps the call across tabs. (7) The final
  usage report falls back to the client clock with a 15 s minimum when the server never
  confirmed seconds, as native does.
- Consequence: Revisit (1) to (4) after the owner's first real web call. Everything above is
  tested against fakes only until then.
