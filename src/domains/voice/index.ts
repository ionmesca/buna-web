/**
 * Voice: Talk to Buna.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S9. Words: CONTEXT.md.
 */
// Voice is a lazy room: this file and actions/ hold metadata only (scripts/check-dist.ts). The
// controller, the transport (src/backend/voice-live.ts) and the screens load with the room.
import { type ComponentType, createElement, lazy, type ReactNode, Suspense } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { endVoice, muteVoice, silenceVoice, talkToBuna } from "./actions"
import type { VoiceHostProps } from "./ui/VoiceHost"

export {
	useVoiceStatus,
	useVoiceSurface,
	type VoiceStatus,
	type VoiceSurface,
} from "./actions/status"
export { voiceEnabled } from "./actions/switch"

/** Every voice action, for the catalogue (src/app/catalog.ts). */
export const voiceActions = [talkToBuna, endVoice, muteVoice, silenceVoice] as const

/** Each surface loads with the voice room, behind its own Suspense so the shell never waits. */
function deferred<P extends object>(
	load: () => Promise<ComponentType<P>>,
	fallback: () => ReactNode,
): ComponentType<P> {
	const Lazy = lazy(async () => ({ default: await load() }))
	return (props: P) => createElement(Suspense, { fallback: fallback() }, createElement(Lazy, props))
}

/** The shell's VoiceHost slot: binds the call, the consent sheet, the reply capsule off Chat. */
export const VoiceHost = deferred<Omit<VoiceHostProps, "adapters" | "timing">>(
	() => import("./ui/VoiceHost").then((m) => m.VoiceHost),
	() => null,
)

/** The shell's VoiceFace slot: the "+" circle while a call is up. */
export const VoiceFace = deferred<{ size: number }>(
	() => import("./ui/VoiceFace").then((m) => m.VoiceFace),
	() => createElement(Icon, { name: "add", size: "lg" }),
)

/** For Chat (S8): the voice pill, or nothing when no call is up. */
export const VoicePill = deferred<{ className?: string }>(
	() => import("./ui/VoicePill").then((m) => m.VoicePill),
	() => null,
)

/** For Cook (S7), whose cover hides the app's own chrome: the call's face with Mute and End behind it,
 *  or nothing when no call is up. */
export const VoiceDock = deferred<object>(
	() => import("./ui/VoiceDock").then((m) => m.VoiceDock),
	() => null,
)
