// The voice room: the app's one call controller, bound to the backend runtime by <VoiceHost>, and
// the start path every entry uses (the + sheet, a long-press on +, the palette, a retry). Loaded
// with the room, never in the first chunk. `startVoice()` is the single enforcement point for the
// kill switch and the consent sheet (native VoiceControllerBox.start + AppTabView.startVoice).
import { type BackendRuntime, runtimeConfig } from "@/backend"
import { loadVoiceAdapters } from "@/backend/voice-live"
import { type VoiceStatus, voiceSurface } from "./actions/status"
import { acceptVoiceConsent, hasVoiceConsent, voiceEnabled } from "./actions/switch"
import { createVoiceController, type VoiceController, type VoiceSnapshot } from "./controller"
import { voicePhase } from "./machine"

let controller: VoiceController | null = null

export function voiceController(): VoiceController | null {
	return controller
}

export function statusOf(s: VoiceSnapshot): VoiceStatus {
	const phase = voicePhase({
		connection: s.connection,
		turn: s.turn,
		silenced: s.silenced,
		reconnecting: s.reconnecting,
		quietWarning: s.quietWarning,
		words: s.draft,
		reply: s.readbackText,
	})
	switch (s.connection.state) {
		case "idle":
			return { state: "idle" }
		case "requestingMic":
		case "connecting":
			return { state: "connecting", reconnecting: s.reconnecting }
		case "live":
			return phase
				? { state: "live", muted: s.muted, level: s.amplitude, turn: s.turn, phase }
				: { state: "idle" }
		default:
			return phase ? { state: "error", phase } : { state: "idle" }
	}
}

/** How long a phone may sit hidden before the call ends (plan 1.9: lock or app switch). */
export const HIDDEN_GRACE_MS = 2000

export interface BindOptions {
	/** Words no request carried, for the chat draft. */
	onHandBack?(words: string): void
	/** A touch device ends the call when the page hides; a desktop keeps it across tabs. */
	touch?: boolean
	/** The page went to the background and the call ended (for the one-line note). */
	onBackgroundEnd?(): void
}

/** Builds the controller over the runtime's adapters. Returns the unbind. */
export async function bindVoice(runtime: BackendRuntime, options: BindOptions = {}) {
	if (controller || !voiceEnabled()) return () => {}
	const config = runtimeConfig()
	const adapters = await loadVoiceAdapters({
		mode: runtime.mode,
		backend: {
			client: runtime.client,
			...(config.status === "ready"
				? { unload: { convexUrl: config.convexUrl, auth: runtime.auth } }
				: {}),
		},
	})
	const bound = createVoiceController({
		backend: adapters.backend,
		makeTransport: adapters.makeTransport,
		clock: runtime.clock,
		hasConsent: () => hasVoiceConsent(),
		...(options.onHandBack ? { onHandBack: options.onHandBack } : {}),
	})
	controller = bound
	const stopPublishing = bound.subscribe(() =>
		voiceSurface.set({ status: statusOf(bound.getSnapshot()) }),
	)
	const stopLifecycle = watchPage(bound, runtime, options)
	return () => {
		stopLifecycle()
		stopPublishing()
		bound.stop()
		if (controller === bound) controller = null
		voiceSurface.set({ status: { state: "idle" } })
	}
}

function watchPage(bound: VoiceController, runtime: BackendRuntime, options: BindOptions) {
	if (typeof window === "undefined") return () => {}
	const onPageHide = () => bound.unload()
	let cancelHidden: (() => void) | undefined
	const onVisibility = () => {
		cancelHidden?.()
		cancelHidden = undefined
		if (!options.touch || document.visibilityState !== "hidden") return
		cancelHidden = runtime.clock.after(HIDDEN_GRACE_MS, () => {
			const state = bound.getSnapshot().connection.state
			if (state === "idle" || state === "error") return
			bound.stop("background")
			options.onBackgroundEnd?.()
		})
	}
	window.addEventListener("pagehide", onPageHide)
	document.addEventListener("visibilitychange", onVisibility)
	return () => {
		cancelHidden?.()
		window.removeEventListener("pagehide", onPageHide)
		document.removeEventListener("visibilitychange", onVisibility)
	}
}

export type StartAnswer = "started" | "consent" | "disabled" | "unready"

/** The one start path: kill switch, then consent, then the call. */
export function startVoice(): StartAnswer {
	if (!voiceEnabled()) return "disabled"
	if (!hasVoiceConsent()) {
		voiceSurface.set({ consentRequested: true })
		return "consent"
	}
	if (!controller) return "unready"
	void controller.start()
	return "started"
}

/** "Start talking" on the consent sheet: record it, then start in the same tap. */
export function acceptConsentAndStart(now: number): StartAnswer {
	acceptVoiceConsent(now)
	voiceSurface.set({ consentRequested: false })
	return startVoice()
}

/** "Not now": nothing starts. */
export function declineConsent(): void {
	voiceSurface.set({ consentRequested: false })
}
