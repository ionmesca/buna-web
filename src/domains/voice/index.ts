/**
 * Voice: Talk to Buna.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S9. Words: CONTEXT.md.
 *
 * Interface stub by P0.3: the signatures are the contract other packages build against; the
 * bodies are placeholders and interface.test.ts holds the expected behaviour as test.fails.
 * The owner implements the bodies and drops `.fails`.
 */
// Voice is a lazy room: this file holds types and metadata only; the controller and the
// transport (src/backend/voice-live.ts, ports in src/backend/voice-port.ts) load with the room.
export { useVoiceStatus, type VoiceStatus } from "./status"
