// The fake GPT-Live transport (ADR 0004): no microphone, no peer, no network. Tests, stories, the
// demo and e2e builds script what the server says with `started`, `input`, `delegation`, … and read
// what the controller sent from `sent`. Never in a production build.
import { MicError, type MicProblem, type VoiceEvent, type VoiceTransport } from "../voice-port"

export interface FakeTransport extends VoiceTransport {
	readonly sent: Array<Record<string, unknown>>
	sentOf(type: string): Array<Record<string, unknown>>
	readonly muted: boolean
	readonly remoteAudio: boolean
	readonly closed: boolean
	readonly micOpen: boolean
	inputLevel: number | null
	outputLevel: number | null
	emit(event: VoiceEvent): void
	started(): void
	input(text: string, startMs: number, endMs: number): void
	output(text: string, startMs: number, endMs: number): void
	delegation(id: string, offsetMs?: number): void
	usage(seconds: number, usageRatio?: number): void
	serverClosed(reason: string, seconds?: number): void
	drop(): void
}

export interface TransportScript {
	micProblem?: MicProblem
	/** Emit `session.started` as soon as the answer is applied (demo and e2e convenience). */
	autoStart: boolean
	onConnect?: (transport: FakeTransport) => void
}

export class ScriptedTransport implements FakeTransport {
	onEvent: ((event: VoiceEvent) => void) | null = null
	readonly sent: Array<Record<string, unknown>> = []
	inputLevel: number | null = 0.2
	outputLevel: number | null = 0
	private isMuted = true
	private remoteOn = true
	private isClosed = false
	private micIsOpen = false
	private readonly script: TransportScript

	constructor(script: TransportScript) {
		this.script = script
	}

	get muted() {
		return this.isMuted
	}
	get remoteAudio() {
		return this.remoteOn
	}
	get closed() {
		return this.isClosed
	}
	get micOpen() {
		return this.micIsOpen
	}

	sentOf(type: string) {
		return this.sent.filter((event) => event.type === type)
	}

	async openMic() {
		if (this.script.micProblem) throw new MicError(this.script.micProblem)
		this.micIsOpen = true
	}

	async connect(exchangeOffer: (sdp: string) => Promise<string>) {
		if (!this.micIsOpen) throw new Error("The microphone is not open.")
		const answer = await exchangeOffer("v=0 fake-offer")
		if (this.isClosed) throw new Error("The call was closed while connecting.")
		if (!answer) throw new Error("The voice service returned an empty answer.")
		this.script.onConnect?.(this)
		if (this.script.autoStart) queueMicrotask(() => this.started())
	}

	send(event: Record<string, unknown>) {
		if (!this.isClosed) this.sent.push(event)
	}
	setMuted(next: boolean) {
		this.isMuted = next
	}
	releaseMic() {
		this.isMuted = true
		this.micIsOpen = false
	}
	setRemoteAudioEnabled(enabled: boolean) {
		this.remoteOn = enabled
	}
	close() {
		this.isClosed = true
		this.micIsOpen = false
	}
	async sampleInputLevel() {
		return this.isClosed || this.isMuted ? null : this.inputLevel
	}
	async sampleOutputLevel() {
		return this.isClosed || !this.remoteOn ? null : this.outputLevel
	}

	emit(event: VoiceEvent) {
		if (!this.isClosed) this.onEvent?.(event)
	}
	started() {
		this.emit({ type: "session.started" })
	}
	input(text: string, startMs: number, endMs: number) {
		this.emit({
			type: "session.input_transcript.delta",
			delta: text,
			start_ms: startMs,
			end_ms: endMs,
		})
	}
	output(text: string, startMs: number, endMs: number) {
		this.emit({
			type: "session.output_transcript.delta",
			delta: text,
			start_ms: startMs,
			end_ms: endMs,
		})
	}
	delegation(id: string, offsetMs = 0) {
		this.emit({ type: "session.delegation.created", delegation: { id }, offset_ms: offsetMs })
	}
	usage(seconds: number, usageRatio?: number) {
		this.emit({
			type: "session.usage.updated",
			usage: { seconds },
			...(usageRatio === undefined ? {} : { context_window: { usage_ratio: usageRatio } }),
		})
	}
	serverClosed(reason: string, seconds?: number) {
		this.emit({
			type: "session.closed",
			reason,
			...(seconds === undefined ? {} : { usage: { seconds } }),
		})
	}
	drop() {
		this.emit({ type: "error", error: { message: "voice disconnected" } })
	}
}
