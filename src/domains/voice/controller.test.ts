// The GPT-Live engine's behaviour contract (ported from native LiveVoiceControllerTests): a fake
// transport emits real Live event JSON, a fake backend stands in for the six `agent/live:*`
// functions, and a fake clock runs every timer.
import { describe, expect, test } from "vitest"
import { createFakeClock } from "@/backend/fake"
import { createFakeVoice } from "@/backend/fake/voice"
import { createVoiceController } from "./controller"
import { VOICE_LINES } from "./delegations"

const flush = async () => {
	for (let i = 0; i < 20; i++) await Promise.resolve()
}

function harness(options: { consent?: boolean; autoStart?: boolean } = {}) {
	const clock = createFakeClock()
	const voice = createFakeVoice({ autoStart: options.autoStart ?? false })
	const handedBack: string[] = []
	const controller = createVoiceController({
		backend: voice.backend,
		makeTransport: () => voice.makeTransport(),
		clock,
		hasConsent: () => options.consent ?? true,
		onHandBack: (words) => handedBack.push(words),
	})
	const transport = () => {
		const current = voice.current()
		if (!current) throw new Error("no transport yet")
		return current
	}
	const tick = async (ms: number, step = 50) => {
		for (let left = ms; left > 0; left -= step) {
			clock.advance(Math.min(step, left))
			await flush()
		}
	}
	const state = () => controller.getSnapshot()
	const start = async () => {
		await controller.start()
		transport().started()
		await flush()
	}
	const contents = (type: string) =>
		transport()
			.sentOf(type)
			.map((event) => event.content)
	return { clock, voice, controller, transport, tick, state, start, contents, handedBack }
}

describe("start", () => {
	test("goes live on session.started with the mic born muted, and watches the feed", async () => {
		const h = harness()
		await h.controller.start()
		expect(h.state().connection).toEqual({ state: "connecting" })
		expect(h.transport().muted).toBe(true)
		h.transport().started()
		await flush()
		expect(h.state().connection).toEqual({ state: "live" })
		expect(h.state().turn).toBe("idle")
		expect(h.transport().muted).toBe(false)
		expect(h.voice.starts).toEqual([{ sdp: "v=0 fake-offer", consent: true }])
	})

	test("session.started that beats the answer still opens the call", async () => {
		const h = harness()
		h.voice.script.onConnect = (transport) => transport.started()
		await h.controller.start()
		expect(h.state().connection).toEqual({ state: "live" })
	})

	test("fails closed when session.started never arrives", async () => {
		const h = harness()
		await h.controller.start()
		await h.tick(8000, 500)
		expect(h.state().connection).toEqual({ state: "error", reason: "connectionLost" })
		expect(h.transport().sentOf("session.close")).toHaveLength(1)
		expect(h.transport().closed).toBe(true)
	})

	test.each([
		["engine_realtime", "notEntitled"],
		["s2s_disabled", "notEntitled"],
		["rate_limited", "rateLimited"],
		["consent_required", "micBlocked"],
		["voice_not_configured", "unknown"],
	] as const)("a %s refusal shows %s and closes the transport", async (code, reason) => {
		const h = harness()
		h.voice.startAnswers.push({ ok: false, error: code })
		await h.controller.start()
		expect(h.state().connection).toEqual({ state: "error", reason })
		expect(h.transport().closed).toBe(true)
		expect(h.voice.starts).toHaveLength(1)
	})

	test("a denied microphone never reaches the server", async () => {
		const h = harness()
		h.voice.script.micProblem = "micBlocked"
		await h.controller.start()
		expect(h.state().connection).toEqual({ state: "error", reason: "micBlocked" })
		expect(h.voice.starts).toEqual([])
	})

	test("consent goes as stored: false when the person has not accepted", async () => {
		const h = harness({ consent: false })
		h.voice.startAnswers.push({ ok: false, error: "consent_required" })
		await h.controller.start()
		expect(h.voice.starts[0]?.consent).toBe(false)
	})

	test("a start stopped during the offer never opens a session", async () => {
		const h = harness()
		const pending = h.controller.start()
		h.controller.stop()
		await pending
		expect(h.voice.starts).toEqual([])
		expect(h.state().connection).toEqual({ state: "idle" })
	})
})

describe("delegation", () => {
	test("one submit per delegation, with the raw transcript", async () => {
		const h = harness()
		await h.start()
		h.transport().input("Add", 0, 200)
		h.transport().input(" milk", 200, 400)
		h.transport().delegation("del_1", 900)
		h.transport().delegation("del_1", 900)
		await h.tick(1000)
		expect(h.voice.submits).toHaveLength(1)
		const submit = h.voice.submits[0]
		expect(submit?.delegationId).toBe("del_1")
		expect(submit?.sessionRowId).toBe("row_1")
		expect(submit?.transcript.map((d) => d.text)).toEqual(["Add", " milk"])
		expect(h.voice.watchedTurns()).toEqual(["del_1"])
		expect(h.state().turn).toBe("executing")
	})

	test("settle waits for the person to stop, and never past its cap", async () => {
		const h = harness()
		await h.start()
		h.transport().input("Add", 0, 200)
		h.transport().delegation("del_1", 300)
		await h.tick(200)
		h.transport().input(" milk", 200, 400)
		await h.tick(300)
		expect(h.voice.submits).toHaveLength(0)
		await h.tick(100)
		expect(h.voice.submits[0]?.transcript.map((d) => d.text)).toEqual(["Add", " milk"])

		h.transport().input("And", 1000, 1100)
		h.transport().delegation("del_2", 1100)
		for (let i = 0; i < 9; i++) {
			await h.tick(100)
			h.transport().input(" more", 1100 + i * 100, 1190 + i * 100)
		}
		expect(h.voice.submits).toHaveLength(2)
	})

	test("noise asks the person what they want", async () => {
		const h = harness()
		h.voice.submitAnswer = () => ({ status: "empty", consumedThroughMs: 0 })
		await h.start()
		h.transport().delegation("del_1", 500)
		await h.tick(1000)
		const sent = h.transport().sentOf("session.thinking.append")
		expect(sent.map((e) => [e.content, e.delegation_id])).toEqual([
			[VOICE_LINES.noRequest, "del_1"],
		])
		expect(h.voice.watchedTurns()).toEqual([])
		expect(h.state().turn).toBe("idle")
	})

	test.each([
		[{ status: "queue_full" } as const, VOICE_LINES.queueFull],
		[{ status: "rejected", error: "session_not_live" } as const, VOICE_LINES.rejected],
	])("a refused submit is said plainly", async (answer, line) => {
		const h = harness()
		h.voice.submitAnswer = () => answer
		await h.start()
		h.transport().input("Add milk", 0, 400)
		h.transport().delegation("del_1", 500)
		await h.tick(1000)
		expect(h.contents("session.commentary.append")).toEqual([line])
	})

	test("progress goes in as thinking once, and the settled speech is spoken", async () => {
		const h = harness()
		await h.start()
		h.transport().input("Add milk", 0, 400)
		h.transport().delegation("del_1", 500)
		await h.tick(1000)
		expect(h.state().draft).toBe("")
		const change = { key: "run_del_1:0", summary: "Added milk to Shopping" }
		h.voice.pushTurn("del_1", { runId: "run_del_1", state: "running", changes: [change] })
		h.voice.pushTurn("del_1", { runId: "run_del_1", state: "running", changes: [change] })
		expect(h.contents("session.thinking.append")).toEqual(["Saved: Added milk to Shopping"])
		h.voice.pushTurn("del_1", {
			runId: "run_del_1",
			state: "settled",
			outcome: "done",
			changes: [change],
			speech: "Done. Milk is on your list.",
		})
		const spoken = h.transport().sentOf("session.commentary.append")
		expect(spoken.map((e) => [e.content, e.delegation_id])).toEqual([
			["Done. Milk is on your list.", "del_1"],
		])
		expect(h.voice.watchedTurns()).toEqual([])
		await h.tick(1000)
		expect(h.state().turn).toBe("idle")
	})

	test("a slow turn says still working once, then speaks the result", async () => {
		const h = harness()
		await h.start()
		h.transport().input("Plan the week", 0, 400)
		h.transport().delegation("del_1", 500)
		await h.tick(1000)
		await h.tick(46_000, 1000)
		expect(h.contents("session.commentary.append")).toEqual([VOICE_LINES.stillWorking])
		h.voice.pushTurn("del_1", { runId: "r", state: "settled", changes: [], speech: "Planned." })
		expect(h.contents("session.commentary.append")).toEqual([VOICE_LINES.stillWorking, "Planned."])
	})

	test("a superseded result goes in as thinking; the newest is spoken", async () => {
		const h = harness()
		await h.start()
		h.transport().input("Add milk", 0, 400)
		h.transport().delegation("del_1", 500)
		await h.tick(1000)
		h.transport().input("No, oat milk", 1500, 1900)
		h.transport().delegation("del_2", 2000)
		await h.tick(1000)
		h.voice.pushTurn("del_1", { runId: "a", state: "settled", changes: [], speech: "Milk added." })
		expect(h.contents("session.thinking.append")).toEqual(["Milk added."])
		expect(h.contents("session.commentary.append")).toEqual([])
	})
})

describe("speaking, silence and mute", () => {
	test("a reply the voice handled alone lands as an exchange when it finishes", async () => {
		const h = harness()
		await h.start()
		h.transport().input("Hi there", 0, 300)
		await h.tick(100)
		h.transport().output("Hello.", 500, 700)
		h.transport().outputLevel = 0.3
		await h.tick(200, 20)
		expect(h.state().turn).toBe("speaking")
		h.transport().outputLevel = 0
		await h.tick(2000, 20)
		expect(h.state().completedReply).toBe("Hello.")
		expect(h.voice.exchanges.map((e) => e.transcript.map((d) => d.text))).toEqual([
			["Hi there", "Hello."],
		])
	})

	test("tap to silence mutes at once, and the next words bring the voice back", async () => {
		const h = harness()
		await h.start()
		h.transport().output("Here is a long answer", 0, 900)
		h.transport().outputLevel = 0.3
		await h.tick(100, 20)
		expect(h.state().turn).toBe("speaking")
		h.controller.tapToSilence()
		expect(h.transport().remoteAudio).toBe(false)
		expect(h.state().silenced).toBe(true)
		expect(h.contents("session.instructions.append")).toEqual([
			"The person tapped stop. Stop speaking and wait.",
		])
		h.transport().input("Wait", 2000, 2200)
		expect(h.transport().remoteAudio).toBe(true)
		expect(h.state().silenced).toBe(false)
	})

	test("mute closes the track and tells GPT-Live", async () => {
		const h = harness()
		await h.start()
		h.controller.toggleMute()
		expect(h.transport().muted).toBe(true)
		expect(h.state().muted).toBe(true)
		h.controller.toggleMute()
		expect(h.transport().sent.map((e) => e.type)).toEqual([
			"session.input_audio.mute",
			"session.input_audio.unmute",
		])
		expect(h.transport().sent.every((e) => typeof e.event_id === "string")).toBe(true)
	})

	test("the feed coalesces one window and sends each line once", async () => {
		const h = harness()
		await h.start()
		h.voice.pushFeed({ lines: [{ key: "a", at: 1, text: "Ana added eggs." }], cursorMs: 0 })
		h.voice.pushFeed({
			lines: [
				{ key: "a", at: 1, text: "Ana added eggs." },
				{ key: "b", at: 2, text: "Friday is now pasta." },
			],
			cursorMs: 0,
		})
		await h.tick(1600)
		const sent = h.transport().sentOf("session.thinking.append")
		expect(sent.map((e) => [e.content, e.delegation_id])).toEqual([
			["Ana added eggs.\nFriday is now pasta.", null],
		])
	})

	test("a quiet call warns, then ends itself", async () => {
		const h = harness()
		await h.start()
		await h.tick(240_000, 10_000)
		expect(h.state().quietWarning).toBe(true)
		await h.tick(30_000, 5000)
		expect(h.state().connection).toEqual({ state: "idle" })
		await h.tick(3000)
		expect(h.voice.usage.at(-1)).toMatchObject({ final: true, endReason: "watchdog" })
	})
})

describe("reconnect, usage and ending", () => {
	test("a lost connection rebuilds from the thread, keeps mute, and old results go with a null id", async () => {
		const h = harness()
		await h.start()
		h.controller.toggleMute()
		h.transport().input("Add milk", 0, 400)
		h.transport().delegation("del_1", 500)
		await h.tick(1000)
		h.transport().drop()
		await h.tick(100)
		expect(h.voice.starts.map((s) => s.replacesSessionRowId)).toEqual([undefined, "row_1"])
		expect(h.state()).toMatchObject({ connection: { state: "connecting" }, reconnecting: true })
		h.voice.pushTurn("del_1", { runId: "r", state: "settled", changes: [], speech: "Milk added." })
		h.transport().started()
		await flush()
		expect(h.state().connection).toEqual({ state: "live" })
		expect(h.transport().muted).toBe(true)
		const spoken = h.transport().sentOf("session.commentary.append")
		expect(spoken.map((e) => [e.content, e.delegation_id])).toEqual([["Milk added.", null]])
	})

	test("reconnect gives up after two attempts", async () => {
		const h = harness()
		await h.start()
		h.voice.startAnswers.push({ ok: false, error: "upstream_failed" })
		h.voice.startAnswers.push({ ok: false, error: "upstream_failed" })
		h.transport().drop()
		await h.tick(2000)
		expect(h.voice.starts).toHaveLength(3)
		expect(h.state().connection).toEqual({ state: "error", reason: "connectionLost" })
	})

	test("usage is reported at most every interval, and the server can end the call", async () => {
		const h = harness()
		await h.start()
		h.transport().usage(5)
		h.transport().usage(6)
		await h.tick(10_000, 1000)
		h.voice.usageAnswer = { continue: false, reason: "quota_exhausted" }
		h.transport().usage(16)
		await flush()
		expect(h.voice.usage.slice(0, 2)).toMatchObject([
			{ seconds: 5, confirmed: true, final: false },
			{ seconds: 16, confirmed: true, final: false },
		])
		expect(h.state().connection).toEqual({ state: "error", reason: "outOfMinutes" })
	})

	test("stop closes gracefully and bills the confirmed seconds", async () => {
		const h = harness()
		await h.start()
		const transport = h.transport()
		h.controller.stop()
		expect(h.state().connection).toEqual({ state: "idle" })
		expect(transport.sentOf("session.close")).toHaveLength(1)
		transport.serverClosed("close_requested", 42)
		await flush()
		expect(h.voice.usage).toEqual([
			{
				sessionRowId: "row_1",
				seconds: 42,
				confirmed: true,
				final: true,
				endReason: "user_stop",
				closeReason: "close_requested",
			},
		])
		expect(transport.closed).toBe(true)
	})

	test("a close that never confirms bills this device's clock, at least the create charge", async () => {
		const h = harness()
		await h.start()
		h.controller.stop()
		await h.tick(3000)
		expect(h.voice.usage).toMatchObject([
			{ seconds: 15, confirmed: false, final: true, closeReason: "connection_lost" },
		])
	})

	test("stop hands unanswered words back to the chat draft", async () => {
		const h = harness()
		await h.start()
		h.transport().input("Remind me to buy", 0, 600)
		h.controller.stop()
		expect(h.handedBack).toEqual(["Remind me to buy"])
	})

	test("leaving the scope hangs up as stop does, and hands no words back", async () => {
		const h = harness()
		await h.start()
		const transport = h.transport()
		transport.input("Remind me to buy", 0, 600)
		h.controller.leave()
		expect(h.state()).toMatchObject({ connection: { state: "idle" }, draft: "" })
		expect(h.handedBack).toEqual([])
		expect(transport.sentOf("session.close")).toHaveLength(1)
		transport.serverClosed("close_requested", 9)
		await flush()
		expect(h.voice.usage).toMatchObject([{ seconds: 9, final: true, endReason: "user_stop" }])
		expect(transport.closed).toBe(true)
	})

	test("a closing page sends session.close and a keepalive bill", async () => {
		const h = harness()
		await h.start()
		h.controller.unload()
		expect(h.voice.transports[0]?.closed).toBe(true)
		expect(h.voice.unloadReports).toMatchObject([
			{ sessionRowId: "row_1", final: true, confirmed: false, endReason: "background" },
		])
		expect(h.state().connection).toEqual({ state: "idle" })
	})

	test("a page back from the cache starts clean: the next call bills only its own seconds", async () => {
		const h = harness()
		await h.start()
		h.transport().usage(500)
		await flush()
		h.controller.unload()
		await h.start()
		h.controller.stop()
		await h.tick(3000)
		expect(h.voice.usage.at(-1)).toMatchObject({ sessionRowId: "row_2", seconds: 15, final: true })
	})

	test("a fresh call drops facts queued for the last one", async () => {
		const h = harness()
		await h.start()
		h.voice.pushFeed({ lines: [{ key: "a", at: 1, text: "Friday is now pasta." }], cursorMs: 0 })
		h.controller.stop()
		await h.tick(3000)
		await h.start()
		await h.tick(1600)
		expect(h.contents("session.thinking.append")).toEqual([])
	})
})
