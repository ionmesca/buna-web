# How voice is tested tonight, and what is not proven

- Date: 2026-10-04 (S9)
- Context: The owner's first real call is his; no test may place one. Storybook covers only
  `src/design-system` (ADR 0007), and the seeded e2e lane cannot sign in until S1 lands.
- Decision: (1) The controller is tested against the fake transport and fake backend on the fake
  clock (unit). (2) The real WebRTC transport is tested in Chromium against a second
  RTCPeerConnection playing GPT-Live, with a Web Audio tone for media and mDNS host names
  rewritten to 127.0.0.1 inside the fake peer (browser project). (3) The adapter over
  `agent/live:*` runs on the fake Convex client (unit) and, free paths only, on the seeded local
  lane (`tests/contract/voice.contract.ts`, `consent: false`). (4) The surfaces are browser tests
  on the fake backend; the pill's readings are also saved as a gallery when `VITE_VOICE_SHOTS=1`.
  (5) The journey (`e2e/voice.spec.ts`) and the shots (`e2e/shots/voice.shots.ts`) ran on a
  fake-backend build (`VITE_FAKE_BACKEND=1 VITE_E2E=1 VITE_BUNA_VOICE=on`) with a Playwright
  config outside the repo, as P1 did; an e2e build always fakes voice (`window.__bunaVoice`).
- Consequence: Voice is built and fake-tested, not verified end to end. Unproven until a real call:
  GPT-Live's real event timing and SDP, Safari's microphone prompt and autoplay, the keepalive
  final report reaching a real deployment, and echo on laptop speakers.
