# Voice seam: S9 fills the port and adds two backend files

- Date: 2026-10-04 (S9)
- Context: P0.3 left `src/backend/voice-port.ts` as a typed stub and owns `src/backend/**`. The
  voice seam (ADR 0004) needs a real transport, a backend adapter, and fakes, and the brief gives
  S9 only `voice-live.ts`, `schemas/voice.ts` and `fake/handlers/voice.ts` there.
- Decision: S9 rewrote `voice-port.ts` to the GPT-Live shapes (native LiveVoiceBackend.swift and
  buna-agent `convex/agent/live.ts`). It added `voice-webrtc.ts` (the browser transport, kept apart
  so the adapter file stays readable), `fake/voice.ts` and `fake/voice-transport.ts` (the
  scriptable pair used by tests, stories, the demo and e2e as `window.__bunaVoice`), and one
  registration line in `fake/handlers/index.ts`. `seams.ts` and `BackendRuntime` are unchanged:
  voice binds lazily through `loadVoiceAdapters()` when the voice room loads, so nothing voice
  ships in the first chunk. The fake loads only behind the literal `VITE_E2E` / `VITE_FAKE_BACKEND`
  checks, so production builds drop it.
- Consequence: P0.3 owners reviewing `src/backend` should treat these files as S9's. No legacy
  realtime path exists on web (`mintRealtimeSecret`, `voiceToolCall` are never called).
