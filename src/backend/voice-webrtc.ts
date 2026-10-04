// The browser half of a GPT-Live call: microphone, remote audio and the `oai-events` data channel,
// mirroring native WebRTCRealtimeTransport. GPT-Live signaling is non-trickle, so the offer waits
// for ICE gathering (capped at 1.5 s) and carries its candidates. The mic track is born muted and
// opens only when the controller says so (after `session.started`). A failed or closed connection
// surfaces as the same `voice disconnected` error event native emits.
import { MicError, type VoiceEvent, type VoiceTransport } from "./voice-port"

export const ICE_GATHERING_CAP_MS = 1500
const CLOSED_WHILE_CONNECTING = "The call was closed while connecting."

export interface WebRtcOptions {
	/** Injected in tests (a loopback peer); the browser's in the app. */
	createPeer?: () => RTCPeerConnection
	getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>
	/** Where remote audio plays; a hidden <audio autoplay playsinline> by default. */
	audioElement?: () => HTMLAudioElement
}

function micProblem(error: unknown): MicError {
	const name = error instanceof DOMException || error instanceof Error ? error.name : ""
	if (name === "NotFoundError" || name === "OverconstrainedError")
		return new MicError("micNotFound")
	if (name === "NotReadableError" || name === "AbortError") return new MicError("micInUse")
	return new MicError("micBlocked")
}

function waitForGathering(peer: RTCPeerConnection, capMs: number): Promise<void> {
	if (peer.iceGatheringState === "complete") return Promise.resolve()
	return new Promise((resolve) => {
		const done = () => {
			peer.removeEventListener("icegatheringstatechange", check)
			clearTimeout(timer)
			resolve()
		}
		const check = () => {
			if (peer.iceGatheringState === "complete") done()
		}
		const timer = setTimeout(done, capMs)
		peer.addEventListener("icegatheringstatechange", check)
	})
}

async function audioLevel(
	peer: RTCPeerConnection | null,
	type: "media-source" | "inbound-rtp",
	selector?: MediaStreamTrack | null,
): Promise<number | null> {
	if (!peer) return null
	try {
		const report = await peer.getStats(selector ?? null)
		for (const stat of report.values()) {
			if (stat.type !== type || stat.kind !== "audio") continue
			if (typeof stat.audioLevel === "number") return stat.audioLevel
		}
	} catch {
		return null
	}
	return null
}

function defaultAudio(): HTMLAudioElement {
	const audio = document.createElement("audio")
	audio.autoplay = true
	audio.setAttribute("playsinline", "")
	audio.hidden = true
	document.body.append(audio)
	return audio
}

class WebRtcTransport implements VoiceTransport {
	onEvent: ((event: VoiceEvent) => void) | null = null
	private stream: MediaStream | null = null
	private peer: RTCPeerConnection | null = null
	private channel: RTCDataChannel | null = null
	private audio: HTMLAudioElement | null = null
	private muted = true
	private closed = false
	private queue: string[] = []
	private readonly options: WebRtcOptions
	/** Rejects on close: a closed RTCPeerConnection never settles the offer it was making. */
	private readonly closing: Promise<never>
	private markClosed: () => void = () => {}

	constructor(options: WebRtcOptions) {
		this.options = options
		this.closing = new Promise<never>((_, reject) => {
			this.markClosed = () => reject(new Error(CLOSED_WHILE_CONNECTING))
		})
		this.closing.catch(() => {})
	}

	private untilClosed<T>(work: Promise<T>): Promise<T> {
		return Promise.race([work, this.closing])
	}

	private track(): MediaStreamTrack | null {
		return this.stream?.getAudioTracks()[0] ?? null
	}

	async openMic(): Promise<void> {
		const getUserMedia =
			this.options.getUserMedia ??
			((c: MediaStreamConstraints) => navigator.mediaDevices.getUserMedia(c))
		let stream: MediaStream
		try {
			stream = await getUserMedia({
				audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
			})
		} catch (error) {
			throw micProblem(error)
		}
		const mic = stream.getAudioTracks()[0]
		// A call ended while the permission prompt was open: the late grant must not leave the mic on.
		if (this.closed || !mic) {
			for (const t of stream.getTracks()) t.stop()
			throw this.closed ? new Error(CLOSED_WHILE_CONNECTING) : new MicError("micNotFound")
		}
		mic.enabled = false
		this.stream = stream
	}

	async connect(exchangeOffer: (sdp: string) => Promise<string>): Promise<void> {
		const mic = this.track()
		if (!mic || !this.stream || this.closed) throw new Error("The microphone is not open.")
		const pc = (this.options.createPeer ?? (() => new RTCPeerConnection({ iceServers: [] })))()
		this.peer = pc
		mic.enabled = !this.muted
		pc.addTrack(mic, this.stream)
		// The event channel exists before the offer, so the offer negotiates it.
		const dc = pc.createDataChannel("oai-events")
		this.channel = dc
		dc.addEventListener("open", () => this.flush())
		dc.addEventListener("message", (event) => this.deliver(event.data))
		pc.addEventListener("track", (event) => this.play(event))
		pc.addEventListener("connectionstatechange", () => {
			if (pc.connectionState === "failed" || pc.connectionState === "closed") this.disconnected(pc)
		})
		await this.untilClosed(pc.createOffer().then((offer) => pc.setLocalDescription(offer)))
		await this.untilClosed(waitForGathering(pc, ICE_GATHERING_CAP_MS))
		// A close during the offer or the wait ends here: the offer must not start a session.
		if (this.closed || this.peer !== pc) throw new Error(CLOSED_WHILE_CONNECTING)
		// Not raced: a start the server already admitted must reach the controller, which closes it.
		const answer = await exchangeOffer(pc.localDescription?.sdp ?? "")
		if (this.closed || this.peer !== pc) throw new Error(CLOSED_WHILE_CONNECTING)
		if (!answer) throw new Error("The voice service returned an empty answer.")
		await this.untilClosed(pc.setRemoteDescription({ type: "answer", sdp: answer }))
	}

	send(event: Record<string, unknown>): void {
		const text = JSON.stringify(event)
		if (this.channel?.readyState === "open") this.channel.send(text)
		else this.queue.push(text)
	}

	setMuted(muted: boolean): void {
		this.muted = muted
		const mic = this.track()
		if (mic) mic.enabled = !muted
	}

	releaseMic(): void {
		this.setMuted(true)
		for (const t of this.stream?.getAudioTracks() ?? []) t.stop()
	}

	setRemoteAudioEnabled(enabled: boolean): void {
		if (this.audio) this.audio.muted = !enabled
	}

	close(): void {
		if (this.closed) return
		this.closed = true
		this.markClosed()
		this.queue = []
		this.channel?.close()
		this.channel = null
		for (const t of this.stream?.getTracks() ?? []) t.stop()
		this.stream = null
		this.peer?.close()
		this.peer = null
		if (this.audio) {
			this.audio.srcObject = null
			this.audio.remove()
			this.audio = null
		}
	}

	sampleInputLevel(): Promise<number | null> {
		if (this.closed || this.muted) return Promise.resolve(null)
		return audioLevel(this.peer, "media-source")
	}

	sampleOutputLevel(): Promise<number | null> {
		if (!this.audio || this.audio.muted) return Promise.resolve(null)
		return audioLevel(this.peer, "inbound-rtp")
	}

	private play(event: RTCTrackEvent): void {
		this.audio ??= (this.options.audioElement ?? defaultAudio)()
		this.audio.srcObject = event.streams[0] ?? new MediaStream([event.track])
		void this.audio.play().catch(() => {})
	}

	private flush(): void {
		const channel = this.channel
		if (channel?.readyState !== "open") return
		const pending = this.queue
		this.queue = []
		for (const text of pending) channel.send(text)
	}

	private deliver(data: unknown): void {
		if (typeof data !== "string") return
		try {
			const parsed: unknown = JSON.parse(data)
			if (parsed && typeof parsed === "object" && typeof (parsed as VoiceEvent).type === "string")
				this.onEvent?.(parsed as VoiceEvent)
		} catch {
			// Not JSON: nothing GPT-Live sends; ignored.
		}
	}

	private disconnected(pc: RTCPeerConnection): void {
		if (this.closed || this.peer !== pc) return
		this.close()
		this.onEvent?.({ type: "error", error: { message: "voice disconnected" } })
	}
}

export function createWebRtcTransport(options: WebRtcOptions = {}): VoiceTransport {
	return new WebRtcTransport(options)
}
