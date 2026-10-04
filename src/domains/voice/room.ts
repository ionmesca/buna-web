// The voice room: the app's one call controller, bound to the backend runtime by <VoiceHost>, and
// the start path every entry uses (the + sheet, a long-press on +, the palette, a retry). Loaded
// with the room, never in the first chunk. `startVoice()` is the single enforcement point for the
// kill switch, whether a call may start now (whose page this is, the connection), and the consent
// sheet (native VoiceControllerBox.start + AppTabView.startVoice).
import { type AuthPort, api, type BackendRuntime, runtimeConfig } from "@/backend"
import { loadVoiceAdapters, type VoiceAdapters } from "@/backend/voice-live"
import { noteScope, scopeChanges } from "./actions/scope-changes"
import { type VoiceStatus, voiceSurface } from "./actions/status"
import { acceptVoiceConsent, hasVoiceConsent, voiceEnabled } from "./actions/switch"
import { createVoiceController, type VoiceController, type VoiceSnapshot } from "./controller"
import { VOICE_ERROR_COPY, type VoiceTiming, voicePhase } from "./machine"
import { nextScope, scopeKnown, type VoiceScope } from "./scope"

let controller: VoiceController | null = null
/** The backend connection is up now (set by bindVoice from the runtime's client). */
let connected: () => boolean = () => true
/** The person's memberships as this tab holds them now, optimistic updates included (bindVoice). */
let membershipsHere: () => unknown = () => undefined
/** The household document as this tab holds it now, ahead of the screen by a render (bindVoice). */
let householdHere: () => unknown = () => undefined
/** Writes this tab sent that have not landed in its reads yet (bindVoice). */
let writesOnTheirWay: () => boolean = () => false

export function voiceController(): VoiceController | null {
	return controller
}

/** The smoothed mic level 0…1, read by the glow every frame (kept out of React state). */
export function voiceLevel(): number {
	return controller?.getSnapshot().amplitude ?? 0
}

export const BACKGROUND_END_NOTE = "Call ended when Buna went to the background"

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
			return phase ? { state: "live", muted: s.muted, turn: s.turn, phase } : { state: "idle" }
		default:
			if (s.connection.state === "error" && s.connection.reason === "notEntitled")
				return { state: "unavailable", reason: VOICE_ERROR_COPY.notEntitled }
			return phase ? { state: "error", phase } : { state: "idle" }
	}
}

/** Keeps the published object when nothing the shell draws changed (the level is not in it). */
function stable(previous: VoiceStatus, next: VoiceStatus): VoiceStatus {
	return JSON.stringify(previous) === JSON.stringify(next) ? previous : next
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
	/** Tests and stories: the fake pair instead of the build's adapters. */
	adapters?: VoiceAdapters
	timing?: Partial<VoiceTiming>
}

/**
 * Builds the controller over the runtime's adapters. Returns the unbind. Always settles after a
 * turn, so a caller that cancels at once (a StrictMode remount) builds nothing.
 */
export async function bindVoice(
	runtime: BackendRuntime,
	options: BindOptions = {},
	signal?: AbortSignal,
) {
	if (!voiceEnabled()) return () => {}
	const adapters = await (options.adapters ?? adaptersFor(runtime))
	if (controller || signal?.aborted) return () => {}
	connected = () => runtime.client.connectionState().isWebSocketConnected
	const memberships = runtime.client.watchQuery(api.householdMembers.listHouseholdsForUser, {})
	membershipsHere = () => memberships.localQueryResult()
	const household = runtime.client.watchQuery(api.households.getHousehold, {})
	householdHere = () => household.localQueryResult()
	// The client counts a mutation until its effects are in the reads (Convex's request manager).
	writesOnTheirWay = () => runtime.client.connectionState().inflightMutations > 0
	const bound = createVoiceController({
		backend: adapters.backend,
		makeTransport: adapters.makeTransport,
		clock: runtime.clock,
		hasConsent: () => hasVoiceConsent(),
		mayStart: mayStartRequest,
		...(options.onHandBack ? { onHandBack: options.onHandBack } : {}),
		...(options.timing ? { timing: options.timing } : {}),
	})
	controller = bound
	const stopPublishing = bound.subscribe(() => {
		const s = bound.getSnapshot()
		voiceSurface.set({
			status: stable(voiceSurface.get().status, statusOf(s)),
			reply: s.readbackText ?? s.completedReply,
		})
	})
	const stopLifecycle = watchPage(bound, runtime, options)
	return () => {
		stopLifecycle()
		stopPublishing()
		// The host leaves with the signed-in frame (a sign-out): no words go to the next scope.
		bound.leave()
		if (controller === bound) controller = null
		voiceSurface.set({
			status: { state: "idle" },
			reply: null,
			notice: null,
			consentRequested: false,
		})
	}
}

function adaptersFor(runtime: BackendRuntime): Promise<VoiceAdapters> {
	const config = runtimeConfig()
	return loadVoiceAdapters({
		mode: runtime.mode,
		backend: {
			client: runtime.client,
			...(config.status === "ready"
				? { unload: { convexUrl: config.convexUrl, auth: runtime.auth } }
				: {}),
		},
	})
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
			voiceSurface.set({ notice: BACKGROUND_END_NOTE })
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

/** Whose call it would be now: undefined until the page learns who is here. */
let scope: VoiceScope | undefined

/**
 * The page is now `seen`'s. When that is another person, another household or no one, a call that
 * is up ends quietly, as hanging up does (no note, no words handed back), and the old scope's reply,
 * note and unanswered consent question go with it. While the household is not answering, a switch
 * can land unseen: nothing new starts (`startVoice`), the consent question closes, and a start
 * request already on its way waits for the household (lifecycle.ts, `mayStart`); a live call
 * carries on.
 */
export function enterVoiceScope(seen: VoiceScope): void {
	const step = nextScope(scope, seen)
	scope = step.scope
	const known = scopeKnown(seen)
	noteScope(step.ends, known)
	if (step.ends) {
		controller?.leave()
		voiceSurface.set({ consentRequested: false, reply: null, notice: null })
	} else if (!known) voiceSurface.set({ consentRequested: false })
}

const watched = new WeakSet<AuthPort>()

/**
 * A sign-out ends the call at once, from the auth state itself: the signed-in frame (and the host
 * in it) may be gone by then, so this listener stays for the page.
 */
export function leaveOnSignOut(auth: AuthPort): void {
	if (watched.has(auth)) return
	watched.add(auth)
	auth.subscribe(() => {
		const session = auth.getSnapshot()
		if (session.status === "loading") return
		const user = session.status === "signedIn" ? session.user.id : null
		if (scope && scope.user !== user) enterVoiceScope(null)
	})
}

export type StartAnswer = "started" | "consent" | "disabled" | "unready"

/**
 * A call may start now: voice knows whose page this is (actions/scope-changes.ts), the connection
 * is up, and no household switch made in this tab is on its way. The backend picks the household
 * when a start lands: a start sent offline waits in the client's queue for whichever household is
 * current when it returns, and one sent behind a switch lands in the new household.
 */
function mayStart(): boolean {
	return scopeChanges() !== null && connected() && !switchOnItsWay() && !householdMoved()
}

/**
 * Where a start request leaves (lifecycle.ts): also not while a write from this tab is on its way.
 * Joining or leaving a household moves it with no flag to move first, and a start sent behind
 * such a write lands after it; once it has landed, the household it moved is in the reads.
 */
function mayStartRequest(): boolean {
	return mayStart() && !writesOnTheirWay()
}

/** This tab already holds another household than voice's: the screen follows on its next render. */
function householdMoved(): boolean {
	let doc: unknown
	try {
		doc = householdHere()
	} catch {
		return true
	}
	const id = (doc as { householdId?: unknown } | null | undefined)?.householdId
	return typeof id === "string" && id !== scope?.household
}

/**
 * Settings' Make default moves the Default flag at once (its optimistic update), before the
 * household on screen follows. The backend sets that flag only for a stored default, and a stored
 * default is the household it serves, so a flag naming another household than voice's is a switch
 * on its way. Memberships that cannot be read count as one too (the household is unknown then).
 */
function switchOnItsWay(): boolean {
	let rows: unknown
	try {
		rows = membershipsHere()
	} catch {
		return true
	}
	if (!Array.isArray(rows)) return false
	// One flag is a signal; none (no stored default) or several (data the backend would not write)
	// say nothing, and the household on screen decides.
	const flagged = rows.filter((row) => row?.isDefault === true)
	return flagged.length === 1 && flagged[0].householdId !== scope?.household
}

/** The one start path: kill switch, then whether a call may start now, then consent, then the call. */
export function startVoice(): StartAnswer {
	if (!voiceEnabled()) return "disabled"
	if (!mayStart()) return "unready"
	if (!hasVoiceConsent()) {
		voiceSurface.set({ consentRequested: true })
		return "consent"
	}
	if (!controller) return "unready"
	voiceSurface.set({ notice: null })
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

/** The one-line note was read (tapped away). */
export function dismissNotice(): void {
	voiceSurface.set({ notice: null })
}
