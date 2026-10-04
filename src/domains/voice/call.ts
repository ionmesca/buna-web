// One voice call's working state, shared by the controller's parts (lifecycle, turns, delegations,
// feed). A port of the fields native LiveVoiceController keeps; the parts are plain functions over
// this record, and the controller wires the hooks that cross between them.
import type { Clock } from "@/backend"
import type { VoiceBackend, VoiceEndReason, VoiceEvent, VoiceTransport } from "@/backend/voice-live"
import type { VoiceConnection, VoiceTiming, VoiceTurn } from "./machine"
import { createFeedRelay, createTimeline } from "./timeline"

export interface CallDeps {
	backend: VoiceBackend
	makeTransport(): VoiceTransport
	clock: Clock
	timing: VoiceTiming
	/** The stored consent; only true is ever sent as `consent`. */
	hasConsent(): boolean
	/** Words the person said that no request carried, handed back to the chat draft on an end. */
	onHandBack?(words: string): void
	/**
	 * A start request may leave now (room.ts): the page knows whose it is (the person and their
	 * household answering) and the connection is up. The backend picks the household when the
	 * request lands, and one sent offline waits in the client's queue for whichever household is
	 * current on return, so a start request waits while this is false. Absent: always.
	 */
	mayStart?(): boolean
}

export interface CallHooks {
	publish(): void
	handle(event: VoiceEvent): void
	refreshTurn(): void
	end(endReason: VoiceEndReason, finalState: VoiceConnection): void
	stop(endReason: VoiceEndReason): void
	reconnect(trigger: "drop" | "refresh", from: number): Promise<void>
}

export interface LiveSession {
	rowId: string
	liveSessionId: string
	openedAt: number
	quietMs: number
	quietWarningMs: number
}

export interface Delegation {
	id: string
	liveSessionId: string
	sessionRowId: string
	offsetMs: number
	submitting: boolean
	/** The latest transcript end the claimed submit carries. */
	carriedThroughMs?: number
	runId?: string
	relayed: Set<string>
	settled: boolean
	resubscribes: number
	unwatch?: () => void
	cancelStillWorking?: () => void
	cancelCeiling?: () => void
}

type Cancel = (() => void) | undefined

export class Call {
	// What the UI reads (published).
	connection: VoiceConnection = { state: "idle" }
	turn: VoiceTurn = "idle"
	draft = ""
	readbackText: string | null = null
	completedReply: string | null = null
	muted = false
	amplitude = 0
	reconnecting = false
	quietWarning = false
	silenced = false

	// The call itself.
	gen = 0
	transport: VoiceTransport | null = null
	session: LiveSession | null = null
	lastSessionRowId: string | null = null
	awaitingStart = false
	signaling = false
	reconnectFrom: number | null = null
	startedBeforeAnswer = false
	hasBeenLive = false
	serverClosed: { seconds?: number; reason?: string } | null = null
	outbox: Array<Record<string, unknown>> = []
	cancelReadyTimeout: Cancel

	// The conversation.
	timeline = createTimeline()
	lastInputAt: number | null = null
	awaitingAnswer = false
	lastOutputDeltaAt: number | null = null
	delegations = new Map<string, Delegation>()
	/** Admitted or pending delegations in creation order; a result not last was superseded. */
	order: string[] = []
	seen = new Set<string>()

	// Chat to voice.
	feedRelay = createFeedRelay()
	feedSinceMs = 0
	feedRetries = 0
	unwatchFeed: Cancel
	cancelFeedFlush: Cancel

	// Billing and refresh.
	usageSeconds: number | null = null
	lastUsageReportAt: number | null = null
	reconnectAttempts = 0
	lastLiveAt: number | null = null
	refreshDue = false

	// Speaking and levels.
	suppressSpeaking = false
	levelAboveCount = 0
	lastLevelAboveAt: number | null = null
	levelActive = false
	speakingSignal = false
	replyOnsetAt: number | null = null
	levelPeak = 0
	cancelReplyDone: Cancel
	cancelLevelPoll: Cancel
	cancelQuiet: Cancel

	readonly deps: CallDeps
	readonly hooks: CallHooks

	constructor(deps: CallDeps, hooks: CallHooks) {
		this.deps = deps
		this.hooks = hooks
	}

	now(): number {
		return this.deps.clock.now()
	}

	sleep(ms: number): Promise<void> {
		return new Promise((resolve) => this.deps.clock.after(ms, resolve))
	}

	isLive(): boolean {
		return this.connection.state === "live"
	}

	/**
	 * Before `session.started` (a reconnect, signaling included) results wait in the outbox for the
	 * next session; they can only belong to the old one, so they go with a null delegation id.
	 */
	send(event: Record<string, unknown>): void {
		if (!this.transport || this.awaitingStart || this.signaling) {
			if (event.type !== "session.thinking.append" && event.type !== "session.commentary.append")
				return
			this.outbox.push({ ...event, delegation_id: null })
			return
		}
		this.sendNow(event)
	}

	sendNow(event: Record<string, unknown>, on: VoiceTransport | null = this.transport): void {
		on?.send({ ...event, event_id: crypto.randomUUID() })
	}
}

/** Reads a number the wire may carry as anything. */
export const numberIn = (value: unknown): number | undefined =>
	typeof value === "number" && Number.isFinite(value) ? value : undefined

export const usageSecondsIn = (event: VoiceEvent): number | undefined =>
	numberIn((event.usage as { seconds?: unknown } | undefined)?.seconds)
