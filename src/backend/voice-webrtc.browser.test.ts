// Loopback tests for the real WebRTC transport (plan 1.9): the transport talks to a second
// RTCPeerConnection in the same page standing in for GPT-Live, with the SDP exchanged through the
// injected `exchangeOffer`. Media is a synthetic tone (Web Audio, started after one real click so
// autoplay allows it), so no microphone and no launch flag are needed. Headless Chromium hides host
// addresses behind mDNS names it cannot resolve, so the fake endpoint rewrites them to 127.0.0.1 on
// the way in and out; the transport under test sees untouched SDP of its own. Nothing here reaches
// OpenAI or Convex.
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { MicError, type VoiceEvent, type VoiceTransport } from "./voice-port"
import { createWebRtcTransport, ICE_GATHERING_CAP_MS } from "./voice-webrtc"

const cleanups: Array<() => void> = []
beforeAll(async () => {
	const button = document.createElement("button")
	button.textContent = "Allow audio"
	document.body.append(button)
	await userEvent.click(button)
	button.remove()
})
afterEach(() => {
	for (const fn of cleanups.splice(0)) fn()
})

async function tone(frequency: number) {
	const context = new AudioContext()
	await context.resume()
	const oscillator = context.createOscillator()
	oscillator.frequency.value = frequency
	const destination = context.createMediaStreamDestination()
	oscillator.connect(destination)
	oscillator.start()
	cleanups.push(() => void context.close())
	return destination.stream
}

const loopback = (sdp: string) => sdp.replace(/[0-9a-f-]+\.local\b/g, "127.0.0.1")

function gathered(peer: RTCPeerConnection) {
	if (peer.iceGatheringState === "complete") return Promise.resolve()
	return new Promise<void>((resolve) => {
		peer.addEventListener("icegatheringstatechange", () => {
			if (peer.iceGatheringState === "complete") resolve()
		})
	})
}

/** A local peer playing the GPT-Live endpoint: answers the offer, sends a tone, echoes events. */
async function fakeEndpoint() {
	const peer = new RTCPeerConnection({ iceServers: [] })
	cleanups.push(() => peer.close())
	const voice = await tone(330)
	const received: Array<Record<string, unknown>> = []
	const offers: string[] = []
	const channel = new Promise<RTCDataChannel>((resolve) => {
		peer.addEventListener("datachannel", (event) => {
			const dc = event.channel
			dc.addEventListener("message", (m) => received.push(JSON.parse(String(m.data))))
			if (dc.readyState === "open") resolve(dc)
			else dc.addEventListener("open", () => resolve(dc))
		})
	})
	const exchangeOffer = async (sdp: string) => {
		offers.push(sdp)
		await peer.setRemoteDescription({ type: "offer", sdp: loopback(sdp) })
		for (const track of voice.getAudioTracks()) peer.addTrack(track, voice)
		await peer.setLocalDescription(await peer.createAnswer())
		await gathered(peer)
		return loopback(peer.localDescription?.sdp ?? "")
	}
	return { peer, received, offers, channel, exchangeOffer }
}

async function connected(): Promise<{
	transport: VoiceTransport
	endpoint: Awaited<ReturnType<typeof fakeEndpoint>>
	mic: MediaStream
	events: VoiceEvent[]
	local: () => RTCPeerConnection | undefined
}> {
	const mic = await tone(440)
	const endpoint = await fakeEndpoint()
	let local: RTCPeerConnection | undefined
	const transport = createWebRtcTransport({
		getUserMedia: async () => mic,
		createPeer: () => {
			local = new RTCPeerConnection({ iceServers: [] })
			return local
		},
	})
	cleanups.push(() => transport.close())
	const events: VoiceEvent[] = []
	transport.onEvent = (event) => events.push(event)
	await transport.openMic()
	await transport.connect(endpoint.exchangeOffer)
	return { transport, endpoint, mic, events, local: () => local }
}

describe("WebRTC transport against a loopback GPT-Live", () => {
	test("the offer carries audio, the event channel and gathered candidates; the mic is born muted", async () => {
		const mic = await tone(440)
		const endpoint = await fakeEndpoint()
		const transport = createWebRtcTransport({ getUserMedia: async () => mic })
		cleanups.push(() => transport.close())
		await transport.openMic()
		const track = mic.getAudioTracks()[0]
		expect(track?.enabled).toBe(false)
		await transport.connect(endpoint.exchangeOffer)
		const offer = endpoint.offers[0] ?? ""
		expect(offer).toContain("m=audio")
		expect(offer).toContain("m=application")
		expect(offer).toMatch(/a=candidate:/)
		expect(track?.enabled).toBe(false)
		expect(await transport.sampleInputLevel()).toBeNull()
	})

	test("events sent before the channel opens arrive in order; server events reach onEvent", async () => {
		const mic = await tone(440)
		const endpoint = await fakeEndpoint()
		const transport = createWebRtcTransport({ getUserMedia: async () => mic })
		cleanups.push(() => transport.close())
		const events: VoiceEvent[] = []
		transport.onEvent = (event) => events.push(event)
		await transport.openMic()
		transport.send({ type: "session.input_audio.unmute", event_id: "e1" })
		await transport.connect(endpoint.exchangeOffer)
		transport.send({ type: "session.thinking.append", event_id: "e2" })
		const dc = await endpoint.channel
		await vi.waitFor(() => expect(endpoint.received.map((e) => e.event_id)).toEqual(["e1", "e2"]))
		dc.send("not json")
		dc.send(JSON.stringify({ type: "session.started" }))
		await vi.waitFor(() => expect(events.map((e) => e.type)).toEqual(["session.started"]))
	})

	test("the remote voice plays: the output level rises above zero", async () => {
		const { transport } = await connected()
		await vi.waitFor(
			async () => expect((await transport.sampleOutputLevel()) ?? 0).toBeGreaterThan(0),
			{ timeout: 8000, interval: 100 },
		)
		transport.setRemoteAudioEnabled(false)
		expect(await transport.sampleOutputLevel()).toBeNull()
	})

	test("unmuted, the mic level rises; muted again, it reads nothing", async () => {
		const { transport, mic } = await connected()
		transport.setMuted(false)
		expect(mic.getAudioTracks()[0]?.enabled).toBe(true)
		await vi.waitFor(
			async () => expect((await transport.sampleInputLevel()) ?? 0).toBeGreaterThan(0),
			{ timeout: 8000, interval: 100 },
		)
		transport.setMuted(true)
		expect(mic.getAudioTracks()[0]?.enabled).toBe(false)
		expect(await transport.sampleInputLevel()).toBeNull()
	})

	test("close stops every track, closes the connection and removes the audio element", async () => {
		const { transport, endpoint, mic, local } = await connected()
		const remote = await endpoint.channel
		await vi.waitFor(() => expect(document.querySelectorAll("audio")).toHaveLength(1))
		transport.close()
		transport.close()
		expect(mic.getAudioTracks().every((t) => t.readyState === "ended")).toBe(true)
		expect(local()?.connectionState).toBe("closed")
		expect(document.querySelectorAll("audio")).toHaveLength(0)
		await vi.waitFor(() => expect(remote.readyState).toBe("closed"), { timeout: 5000 })
		expect(await transport.sampleOutputLevel()).toBeNull()
	})

	test("a hang-up releases the mic at once; the event channel stays open for the close", async () => {
		const { transport, endpoint, mic } = await connected()
		const remote = await endpoint.channel
		transport.setMuted(false)
		transport.releaseMic()
		expect(mic.getAudioTracks().every((t) => t.readyState === "ended")).toBe(true)
		expect(await transport.sampleInputLevel()).toBeNull()
		transport.send({ type: "session.close", event_id: "bye" })
		await vi.waitFor(() => expect(endpoint.received.map((e) => e.event_id)).toContain("bye"))
		// Waited for: on a busy machine Chromium still said "connecting" here, on a channel that had opened and
		// brought the message. One that was closed never says "open" again.
		await vi.waitFor(() => expect(remote.readyState).toBe("open"))
	})

	test("a failed connection surfaces the native `voice disconnected` error once", async () => {
		let local: RTCPeerConnection | null = null
		const mic = await tone(440)
		const endpoint = await fakeEndpoint()
		const transport = createWebRtcTransport({
			getUserMedia: async () => mic,
			createPeer: () => {
				local = new RTCPeerConnection({ iceServers: [] })
				return local
			},
		})
		cleanups.push(() => transport.close())
		const events: VoiceEvent[] = []
		transport.onEvent = (event) => events.push(event)
		await transport.openMic()
		await transport.connect(endpoint.exchangeOffer)
		const peer = local as RTCPeerConnection | null
		if (!peer) throw new Error("no peer")
		Object.defineProperty(peer, "connectionState", { value: "failed" })
		peer.dispatchEvent(new Event("connectionstatechange"))
		peer.dispatchEvent(new Event("connectionstatechange"))
		expect(events).toEqual([{ type: "error", error: { message: "voice disconnected" } }])
		expect(mic.getAudioTracks().every((t) => t.readyState === "ended")).toBe(true)
	})

	test("ICE gathering is capped: an unreachable STUN server does not hold the offer", async () => {
		const mic = await tone(440)
		let state = ""
		const transport = createWebRtcTransport({
			getUserMedia: async () => mic,
			createPeer: () => {
				const peer = new RTCPeerConnection({ iceServers: [{ urls: "stun:192.0.2.1:3478" }] })
				cleanups.push(() => peer.close())
				return peer
			},
		})
		cleanups.push(() => transport.close())
		await transport.openMic()
		const started = performance.now()
		await expect(
			transport.connect(async (sdp) => {
				state = sdp
				throw new Error("stop here")
			}),
		).rejects.toThrow("stop here")
		const waited = performance.now() - started
		expect(state).toContain("m=audio")
		expect(waited).toBeLessThan(ICE_GATHERING_CAP_MS + 1000)
	})

	test("a closed call never offers: close during connect stops before the exchange", async () => {
		const mic = await tone(440)
		const transport = createWebRtcTransport({ getUserMedia: async () => mic })
		await transport.openMic()
		const exchange = vi.fn(async () => "")
		const pending = transport.connect(exchange)
		transport.close()
		await expect(pending).rejects.toThrow("closed while connecting")
		expect(exchange).not.toHaveBeenCalled()
	})

	test("a call ended while the permission prompt is open releases the mic once it is granted", async () => {
		const mic = await tone(440)
		let grant: (stream: MediaStream) => void = () => {}
		const transport = createWebRtcTransport({
			getUserMedia: () => new Promise<MediaStream>((resolve) => (grant = resolve)),
		})
		const opening = transport.openMic()
		transport.close()
		grant(mic)
		await expect(opening).rejects.toThrow("closed while connecting")
		expect(mic.getAudioTracks().every((t) => t.readyState === "ended")).toBe(true)
	})

	test("microphone refusals map to the native reasons", async () => {
		const cases: Array<[string, string]> = [
			["NotAllowedError", "micBlocked"],
			["SecurityError", "micBlocked"],
			["NotFoundError", "micNotFound"],
			["OverconstrainedError", "micNotFound"],
			["NotReadableError", "micInUse"],
			["AbortError", "micInUse"],
		]
		for (const [name, problem] of cases) {
			const transport = createWebRtcTransport({
				getUserMedia: async () => {
					throw new DOMException("refused", name)
				},
			})
			const error = await transport.openMic().catch((e: unknown) => e)
			expect(error).toBeInstanceOf(MicError)
			expect((error as MicError).problem).toBe(problem)
		}
	})
})
