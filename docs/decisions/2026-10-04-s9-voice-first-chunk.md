# Voice keeps its status and kill switch in `actions/`

- Date: 2026-10-04 (S9)
- Context: Voice is a lazy room: `check-dist` lets the first chunk hold only a domain's `index.ts`,
  `actions.ts` and `actions/`. The "+" circle, the palette and Chat need the voice status and
  whether voice is on before the room loads.
- Decision: `actions/status.ts` (the tiny status store, moved from P0.3's `status.ts`),
  `actions/switch.ts` (kill switch and consent flag) and `actions/inputs.ts` sit in `actions/`.
  The controller, transport and UI load with the room. `VoiceStatus` grew to
  idle | connecting | live (muted, level, turn, phase) | ending | unavailable | error, so the
  shell can draw every reading without loading the room.
- Consequence: Consumers import `useVoiceStatus`, `useVoiceSurface` and `voiceEnabled` from
  `@/domains/voice`; nothing else in the domain is public outside the room.
