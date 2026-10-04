/**
 * Voice: Talk to Buna.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S9. Words: CONTEXT.md.
 */
// Voice is a lazy room: this file and actions/ hold metadata only (scripts/check-dist.ts). The
// controller, the transport (src/backend/voice-live.ts) and the screens load with the room.
import { endVoice, muteVoice, talkToBuna } from "./actions"

export {
	useVoiceStatus,
	useVoiceSurface,
	type VoiceStatus,
	type VoiceSurface,
} from "./actions/status"
export { voiceEnabled } from "./actions/switch"

/** Every voice action, for the catalogue (src/app/catalog.ts). */
export const voiceActions = [talkToBuna, endVoice, muteVoice] as const
