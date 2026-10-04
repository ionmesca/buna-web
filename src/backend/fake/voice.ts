// The voice seam's fakes (ADR 0004): a scriptable stand-in for GPT-Live (the transport) and for the
// `agent/live:*` functions (the backend), driven by tests, stories, the demo and e2e builds
// (`window.__bunaVoice`). No microphone, no network, no model. Never in a production build.
import type {
	LiveFeedPage,
	LiveStart,
	LiveSubmit,
	LiveTurn,
	TranscriptLine,
	UsageAnswer,
	UsageReport,
	VoiceBackend,
	VoiceTransport,
} from "../voice-port"
import { type FakeTransport, ScriptedTransport, type TransportScript } from "./voice-transport"

export type { FakeTransport }

type Listener<T> = { onValue: (value: T) => void; onFailure: () => void }

export interface FakeVoice {
	backend: VoiceBackend
	makeTransport(): VoiceTransport
	readonly transports: FakeTransport[]
	current(): FakeTransport | undefined
	script: TransportScript
	readonly starts: Array<{ sdp: string; consent: boolean; replacesSessionRowId?: string }>
	readonly submits: Array<{
		sessionRowId: string
		delegationId: string
		transcript: TranscriptLine[]
	}>
	readonly exchanges: Array<{ transcript: TranscriptLine[]; heardThroughMs?: number }>
	readonly usage: UsageReport[]
	readonly unloadReports: UsageReport[]
	/** Answers for the next starts, in order; then `ok` rows `row_1`, `row_2`, … */
	startAnswers: Array<LiveStart | Error>
	/** The answer to a submit; admitted as `run_<delegationId>`, consuming what it carried. */
	submitAnswer: (input: {
		delegationId: string
		transcript: TranscriptLine[]
	}) => LiveSubmit | Error
	usageAnswer: UsageAnswer
	pushTurn(delegationId: string, turn: LiveTurn | null): void
	failTurn(delegationId: string): void
	pushFeed(page: LiveFeedPage): void
	failFeed(): void
	watchedTurns(): string[]
}

const DEFAULT_LIMITS = { quietMs: 240_000, quietWarningMs: 30_000, maxSessionMs: 3_600_000 }

function answer<T>(value: T | Error): T {
	if (value instanceof Error) throw value
	return value
}

const maxEnd = (transcript: TranscriptLine[]) => Math.max(0, ...transcript.map((d) => d.endMs))

/** The `agent/live:*` stand-in: records every call and answers from the fake's script. */
class ScriptedBackend implements VoiceBackend {
	readonly turns = new Map<string, Set<Listener<LiveTurn | null>>>()
	readonly feeds = new Set<Listener<LiveFeedPage>>()
	private rows = 0
	private readonly fake: FakeVoice

	constructor(fake: FakeVoice) {
		this.fake = fake
	}

	async startLiveSession(input: { sdp: string; consent: boolean; replacesSessionRowId?: string }) {
		this.fake.starts.push(input)
		const next = this.fake.startAnswers.shift()
		if (next) return answer(next)
		this.rows += 1
		return {
			ok: true as const,
			sessionRowId: `row_${this.rows}`,
			liveSessionId: `live_${this.rows}`,
			answerSdp: "v=0 fake-answer",
			limits: DEFAULT_LIMITS,
		}
	}
	async submitVoiceTurn(input: FakeVoice["submits"][number] & { offsetMs: number }) {
		this.fake.submits.push(input)
		return answer(this.fake.submitAnswer(input))
	}
	async recordVoiceExchange(input: { transcript: TranscriptLine[]; heardThroughMs?: number }) {
		this.fake.exchanges.push(input)
		return { consumedThroughMs: maxEnd(input.transcript) }
	}
	async reportVoiceUsage(report: UsageReport) {
		this.fake.usage.push(report)
		return this.fake.usageAnswer
	}
	watchVoiceTurn(
		input: { delegationId: string },
		onValue: (turn: LiveTurn | null) => void,
		onFailure: () => void,
	) {
		const listener = { onValue, onFailure }
		const set = this.turns.get(input.delegationId) ?? new Set()
		this.turns.set(input.delegationId, set)
		set.add(listener)
		return () => void set.delete(listener)
	}
	watchVoiceFeed(_input: unknown, onValue: (page: LiveFeedPage) => void, onFailure: () => void) {
		const listener = { onValue, onFailure }
		this.feeds.add(listener)
		return () => void this.feeds.delete(listener)
	}
	reportOnUnload(report: UsageReport) {
		this.fake.unloadReports.push(report)
	}
}

class ScriptedVoice implements FakeVoice {
	readonly backend: ScriptedBackend
	readonly transports: FakeTransport[] = []
	script: TransportScript
	readonly starts: FakeVoice["starts"] = []
	readonly submits: FakeVoice["submits"] = []
	readonly exchanges: FakeVoice["exchanges"] = []
	readonly usage: UsageReport[] = []
	readonly unloadReports: UsageReport[] = []
	startAnswers: Array<LiveStart | Error> = []
	usageAnswer: UsageAnswer = { continue: true }
	submitAnswer: FakeVoice["submitAnswer"] = ({ delegationId, transcript }) => ({
		status: "admitted",
		runId: `run_${delegationId}`,
		consumedThroughMs: maxEnd(transcript),
	})

	constructor(script: Partial<TransportScript>) {
		this.script = { autoStart: false, ...script }
		this.backend = new ScriptedBackend(this)
		this.makeTransport = this.makeTransport.bind(this)
	}

	current() {
		return this.transports.at(-1)
	}
	makeTransport(): VoiceTransport {
		const transport = new ScriptedTransport(this.script)
		this.transports.push(transport)
		return transport
	}
	pushTurn(id: string, turn: LiveTurn | null) {
		for (const l of [...(this.backend.turns.get(id) ?? [])]) l.onValue(turn)
	}
	failTurn(id: string) {
		const set = this.backend.turns.get(id)
		this.backend.turns.delete(id)
		for (const l of [...(set ?? [])]) l.onFailure()
	}
	pushFeed(page: LiveFeedPage) {
		for (const l of [...this.backend.feeds]) l.onValue(page)
	}
	failFeed() {
		const all = [...this.backend.feeds]
		this.backend.feeds.clear()
		for (const l of all) l.onFailure()
	}
	watchedTurns() {
		return [...this.backend.turns].filter(([, set]) => set.size > 0).map(([id]) => id)
	}
}

export function createFakeVoice(script: Partial<TransportScript> = {}): FakeVoice {
	return new ScriptedVoice(script)
}

/**
 * The fake for an e2e build or the demo: GPT-Live starts on its own, and Playwright drives the
 * rest through `window.__bunaVoice` (the same object). One per page: StrictMode (the dev server)
 * loads the adapters twice, and a second fake would leave Playwright holding a pair no call uses.
 */
export function installFakeVoice(): FakeVoice {
	const page = typeof window === "undefined" ? null : (window as { __bunaVoice?: FakeVoice })
	if (page?.__bunaVoice) return page.__bunaVoice
	const fake = createFakeVoice({ autoStart: true })
	if (page) page.__bunaVoice = fake
	return fake
}
