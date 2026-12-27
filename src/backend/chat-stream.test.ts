// The chat stream (plan 1.9): the backend's golden turns (fixtures/sse, exported from
// convex/agent/contract/fixtures.ts by `bun run inputs:refresh`) read into chat events, and the
// transport's ways a turn can end. No network: the transport takes an injected fetch.
import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { type ChatEvent, createChatStreamParser, createChatTransport } from "./chat-stream"
import { ERROR_COPY } from "./errors"
import { createScriptedChat, sseTurn } from "./fake/scriptedChat"

const golden = (name: string) =>
	readFileSync(new URL(`../../fixtures/sse/${name}.sse`, import.meta.url), "utf8")

function parse(text: string | Uint8Array[]): ChatEvent[] {
	const events: ChatEvent[] = []
	const parser = createChatStreamParser((event) => events.push(event))
	for (const chunk of typeof text === "string" ? [text] : text) parser.push(chunk)
	parser.end()
	return events
}

const textOf = (events: ChatEvent[]) =>
	events.flatMap((e) => (e.type === "text" ? [e.delta] : [])).join("")

test("a conversational turn: the run, the reply text, then finish and done", () => {
	const events = parse(golden("conversationalTurn"))
	expect(events[0]).toEqual({ type: "start" })
	expect(events[1]).toEqual({ type: "turn", runId: "chat_fixture_conv", clientTurnId: "ct_conv_1" })
	expect(textOf(events)).toBe("Roasting brings out sweetness in beets — try 200°C for 40 min.")
	expect(events.slice(-2)).toEqual([{ type: "finish" }, { type: "done" }])
})

test("a planning turn carries reasoning, the tool call and the change receipt", () => {
	const events = parse(golden("planMealTurn"))
	expect(events).toContainEqual({
		type: "reasoning",
		id: "r0",
		delta: "No dinner tonight; Lentil Curry is quick and varied.",
	})
	expect(events).toContainEqual({
		type: "tool",
		state: "input",
		toolCallId: "call_plan_1",
		toolName: "planMeal",
	})
	expect(events).toContainEqual({ type: "tool", state: "output", toolCallId: "call_plan_1" })
	const change = events.find((e) => e.type === "change")
	expect(change).toMatchObject({
		type: "change",
		change: { runId: "chat_fixture_plan", kind: "plan_slot", slotId: "slot_fixture_1" },
	})
	expect(textOf(events)).toBe("I've put a dinner suggestion on your calendar to review.")
})

test("a recommendation turn carries its card with the backend's own actions", () => {
	const result = parse(golden("recommendationTurn")).find((e) => e.type === "result")
	expect(result).toMatchObject({
		type: "result",
		result: {
			id: "agentRecommendations_fixture_1",
			kind: "recipe_recommendation",
			title: "Lentil Curry",
			appUrl: "https://heybuna.com/recipes/lentil-curry",
			actions: [{ id: "accept", kind: "accept", label: "Use" }],
		},
	})
})

test("queued, duplicate, planning and lifecycle turns", () => {
	expect(parse(golden("queuedSubmitTurn"))[1]).toEqual({
		type: "queued",
		runId: "chat_fixture_queued",
		clientTurnId: "ct_queued_1",
	})
	expect(parse(golden("duplicateSubmitTurn"))[1]).toEqual({
		type: "duplicate",
		runId: "chat_fixture_plan",
		clientTurnId: "ct_plan_1",
	})
	const planning = parse(golden("planningSignalTurn")).filter((e) => e.type === "planning")
	expect(planning.map((e) => e.type === "planning" && e.data.phase)).toEqual([
		"started",
		"completed",
	])
	const lifecycle = parse(golden("lifecycleTraceTurn")).filter((e) => e.type === "lifecycle")
	expect(lifecycle).toHaveLength(6)
	expect(lifecycle[3]).toMatchObject({ data: { type: "readback_finished", outcome: "mismatched" } })
})

test("an admission refusal arrives as its code and the backend's sentence", () => {
	const events = parse(golden("expiredAttachmentSubmitTurn"))
	expect(events).toContainEqual({
		type: "admission-error",
		code: "attachment_expired",
		recovery: "choose_photo_again",
		clientTurnId: "ct_photo_expired",
	})
	expect(events).toContainEqual({
		type: "error",
		message: "That photo is no longer ready to send.",
	})
})

test("every golden turn parses with no malformed parts", () => {
	for (const name of [
		"attachmentFingerprintConflictTurn",
		"attachmentObservationFailureTurn",
		"duplicateAttachmentSubmitTurn",
	]) {
		const events = parse(golden(name))
		expect(events.at(-1)).toEqual({ type: "done" })
		expect(events.some((e) => e.type === "error" && e.code === "malformed_stream")).toBe(false)
	}
})

test("text split inside a multi-byte character and across event boundaries reads whole", () => {
	const bytes = new TextEncoder().encode(golden("conversationalTurn"))
	const at = bytes.indexOf(0xe2) + 1
	const chunks = [bytes.slice(0, 7), bytes.slice(7, at), bytes.slice(at)]
	expect(textOf(parse(chunks))).toBe(
		"Roasting brings out sweetness in beets — try 200°C for 40 min.",
	)
})

test("unknown part types are skipped; three malformed parts fail the turn", () => {
	const lenient = parse('data: {"type":"source-url","url":"x"}\n\ndata: {"type":"finish"}\n\n')
	expect(lenient).toEqual([{ type: "finish" }])
	const broken = parse(
		'data: {nope\n\ndata: {"type":"text-delta"}\n\ndata: [1]\n\ndata: {"type":"finish"}\n\n',
	)
	expect(broken).toEqual([{ type: "error", code: "malformed_stream", message: ERROR_COPY.generic }])
})

function fakeFetch(respond: (url: string, init: RequestInit) => Response | Promise<Response>) {
	const calls: Array<{ url: string; init: RequestInit }> = []
	const fetch = async (url: string | URL | Request, init?: RequestInit) => {
		calls.push({ url: String(url), init: init ?? {} })
		return respond(String(url), init ?? {})
	}
	return { fetch: fetch as typeof globalThis.fetch, calls }
}

const sse = (text: string) =>
	new Response(text, { status: 200, headers: { "content-type": "text/event-stream" } })

test("the transport posts the turn with the bearer token and streams events until finish", async () => {
	const { fetch, calls } = fakeFetch(() => sse(golden("conversationalTurn")))
	const transport = createChatTransport({
		siteUrl: "http://127.0.0.1:3211",
		getToken: async () => "token-1",
		fetch,
	})
	const events: ChatEvent[] = []
	const end = await transport.send(
		{ message: "How long for beets?", clientTurnId: "ct_conv_1" },
		{ onEvent: (e) => events.push(e) },
	)
	expect(end).toEqual({ status: "finished" })
	expect(calls[0]?.url).toBe("http://127.0.0.1:3211/agent/chat/stream")
	expect(calls[0]?.init.method).toBe("POST")
	expect(new Headers(calls[0]?.init.headers).get("authorization")).toBe("Bearer token-1")
	expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
		message: "How long for beets?",
		clientTurnId: "ct_conv_1",
		drafts: true,
	})
	expect(textOf(events)).toContain("Roasting brings out")
})

test("a turn ends honestly: refused, not sent, or unknown when the stream stops early", async () => {
	const tooLong = createChatTransport({
		siteUrl: "http://127.0.0.1:3211",
		getToken: async () => "t",
		fetch: fakeFetch(() => sse("")).fetch,
	})
	expect(
		await tooLong.send({ message: "x".repeat(2001), clientTurnId: "c" }, { onEvent: () => {} }),
	).toMatchObject({ status: "failed", code: "message_too_long", outcome: "not_sent" })

	const signedOut = createChatTransport({
		siteUrl: "http://127.0.0.1:3211",
		getToken: async () => null,
		fetch: fakeFetch(() => sse("")).fetch,
	})
	expect(
		await signedOut.send({ message: "hi", clientTurnId: "c" }, { onEvent: () => {} }),
	).toMatchObject({ status: "failed", code: "signed_out", outcome: "not_sent" })

	const refused = createChatTransport({
		siteUrl: "http://127.0.0.1:3211",
		getToken: async () => "t",
		fetch: fakeFetch(() => new Response('{"error":"nope"}', { status: 401 })).fetch,
	})
	expect(
		await refused.send({ message: "hi", clientTurnId: "c" }, { onEvent: () => {} }),
	).toMatchObject({ status: "failed", code: "signed_out", outcome: "rejected" })

	const cut = createChatTransport({
		siteUrl: "http://127.0.0.1:3211",
		getToken: async () => "t",
		fetch: fakeFetch(() =>
			sse('data: {"type":"start"}\n\ndata: {"type":"text-delta","id":"t","delta":"Hal'),
		).fetch,
	})
	expect(await cut.send({ message: "hi", clientTurnId: "c" }, { onEvent: () => {} })).toEqual({
		status: "failed",
		code: "connection_lost",
		message: ERROR_COPY.unknown,
		outcome: "unknown",
	})

	const backendError = createChatTransport({
		siteUrl: "http://127.0.0.1:3211",
		getToken: async () => "t",
		fetch: fakeFetch(() => sse(golden("expiredAttachmentSubmitTurn"))).fetch,
	})
	expect(
		await backendError.send({ message: "hi", clientTurnId: "c" }, { onEvent: () => {} }),
	).toEqual({
		status: "failed",
		code: "attachment_expired",
		message: "That photo is no longer ready to send.",
		outcome: "rejected",
	})
})

test("stopping a reply aborts the request and says whether it was sent", async () => {
	let fetched = () => {}
	const reached = new Promise<void>((resolve) => {
		fetched = resolve
	})
	const hanging = fakeFetch(
		(_url, init) =>
			new Promise<Response>((_resolve, reject) => {
				fetched()
				init.signal?.addEventListener("abort", () =>
					reject(new DOMException("aborted", "AbortError")),
				)
			}),
	).fetch
	const transport = createChatTransport({
		siteUrl: "http://127.0.0.1:3211",
		getToken: async () => "t",
		fetch: hanging,
	})
	const early = new AbortController()
	const before = transport.send(
		{ message: "hi", clientTurnId: "c1" },
		{ onEvent: () => {}, signal: early.signal },
	)
	early.abort()
	expect(await before).toEqual({ status: "aborted", sent: false })

	const late = new AbortController()
	const after = transport.send(
		{ message: "hi", clientTurnId: "c2" },
		{ onEvent: () => {}, signal: late.signal },
	)
	await reached
	late.abort()
	expect(await after).toEqual({ status: "aborted", sent: true })
})

test("a turn that fails after the backend admitted it is unknown, not refused: changes may have landed", async () => {
	const admittedThenBroken = [
		'data: {"type":"start"}',
		'data: {"type":"data-turn","data":{"runId":"r1","clientTurnId":"c"}}',
		'data: {"type":"data-change","data":{"runId":"r1","kind":"plan_slot","slotId":"s1"}}',
		"data: {broken",
		"data: {broken",
		"data: {broken",
	].join("\n\n")
	const admittedThenError = [
		'data: {"type":"start"}',
		'data: {"type":"data-turn","data":{"runId":"r2","clientTurnId":"c"}}',
		'data: {"type":"error","errorText":"The reply stopped early."}',
		'data: {"type":"finish"}',
	].join("\n\n")
	// The turn header was unreadable (skipped), but a change arrived: work happened before the error.
	const unreadableHeaderThenChange = [
		'data: {"type":"start"}',
		'data: {"type":"data-turn","data":{"runId":"r3"}}',
		'data: {"type":"data-change","data":{"runId":"r3","kind":"plan_slot","slotId":"s1"}}',
		'data: {"type":"error","errorText":"The reply stopped early."}',
	].join("\n\n")
	for (const [body, code, message] of [
		[admittedThenBroken, "malformed_stream", ERROR_COPY.generic],
		[admittedThenError, "agent_error", "The reply stopped early."],
		[unreadableHeaderThenChange, "agent_error", "The reply stopped early."],
	] as const) {
		const transport = createChatTransport({
			siteUrl: "http://127.0.0.1:3211",
			getToken: async () => "t",
			fetch: fakeFetch(() => sse(`${body}\n\n`)).fetch,
		})
		expect(
			await transport.send({ message: "hi", clientTurnId: "c" }, { onEvent: () => {} }),
		).toEqual({ status: "failed", code, message, outcome: "unknown" })
	}
})

test("the scripted chat plays recorded turns through the same parser and endings", async () => {
	const chat = createScriptedChat((request) =>
		request.message === "photo"
			? golden("expiredAttachmentSubmitTurn")
			: sseTurn("r1", request.clientTurnId, "Hi ", "there"),
	)
	const events: ChatEvent[] = []
	expect(
		await chat.send({ message: "hello", clientTurnId: "c1" }, { onEvent: (e) => events.push(e) }),
	).toEqual({
		status: "finished",
	})
	expect(textOf(events)).toBe("Hi there")
	expect(
		await chat.send({ message: "photo", clientTurnId: "c2" }, { onEvent: () => {} }),
	).toMatchObject({
		status: "failed",
		code: "attachment_expired",
		outcome: "rejected",
	})
	expect(chat.sent.map((r) => r.clientTurnId)).toEqual(["c1", "c2"])
})
