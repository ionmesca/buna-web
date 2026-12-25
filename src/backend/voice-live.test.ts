// The real `agent/live:*` adapter over the Convex-client seam, run on the fake client and its fake
// handlers: answers are parsed at the edge, and live subscriptions deliver turns as they change.
import { expect, test } from "vitest"
import { createFakeBackend } from "./fake"
import { parseLiveStart } from "./schemas/voice"
import { createVoiceBackend } from "./voice-live"

const line = (text: string, startMs: number, endMs: number) =>
	({ speaker: "user", text, startMs, endMs }) as const

test("a start without consent is refused before anything opens", async () => {
	const fake = createFakeBackend()
	const voice = createVoiceBackend({ client: fake.client })
	expect(await voice.startLiveSession({ sdp: "v=0", consent: false })).toEqual({
		ok: false,
		error: "consent_required",
	})
	expect(fake.db.all("agentVoiceSessions")).toEqual([])
})

test("an entitlement refusal carries its reason as the error", () => {
	const quota = { ok: false, enabled: false, reason: "quota_exceeded", message: "Monthly…" }
	expect(parseLiveStart(quota)).toEqual({ ok: false, error: "quota_exceeded" })
	expect(parseLiveStart({ ok: false })).toEqual({ ok: false, error: "unknown" })
	expect(parseLiveStart("nonsense")).toEqual({ ok: false, error: "upstream_failed" })
})

test("a start answers the SDP and limits; a submit is admitted once and followed live", async () => {
	const fake = createFakeBackend()
	const voice = createVoiceBackend({ client: fake.client })
	const start = await voice.startLiveSession({ sdp: "v=0", consent: true })
	if (!start.ok) throw new Error(start.error)
	expect(start).toMatchObject({ answerSdp: "v=0 fake-answer", limits: { quietMs: 240_000 } })

	const input = {
		sessionRowId: start.sessionRowId,
		delegationId: "del_1",
		offsetMs: 500,
		transcript: [line("Add milk", 0, 400)],
	}
	const admitted = await voice.submitVoiceTurn(input)
	expect(admitted).toMatchObject({ status: "admitted", consumedThroughMs: 400 })
	expect(await voice.submitVoiceTurn(input)).toMatchObject({ status: "duplicate" })

	const seen: unknown[] = []
	const stop = voice.watchVoiceTurn(
		{ sessionRowId: start.sessionRowId, delegationId: "del_1" },
		(turn) => seen.push(turn),
		() => seen.push("failed"),
	)
	await fake.settle()
	expect(seen.at(-1)).toMatchObject({ state: "running", changes: [] })
	stop()

	expect(
		await voice.reportVoiceUsage({
			sessionRowId: start.sessionRowId,
			seconds: 30,
			confirmed: true,
			final: true,
		}),
	).toEqual({ continue: false })
	expect(await voice.submitVoiceTurn({ ...input, delegationId: "del_2" })).toEqual({
		status: "rejected",
		error: "session_not_live",
	})
})

test("a failing subscription reports once", async () => {
	const fake = createFakeBackend()
	const voice = createVoiceBackend({ client: fake.client })
	fake.failQuery("agent/live:voiceFeed", new Error("boom"))
	let failures = 0
	voice.watchVoiceFeed(
		{ sessionRowId: "x", sinceMs: 0 },
		() => {},
		() => {
			failures += 1
		},
	)
	await fake.settle()
	expect(failures).toBe(1)
})
