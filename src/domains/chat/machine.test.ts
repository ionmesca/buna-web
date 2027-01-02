// A live turn from the backend's golden turns (fixtures/sse), played through the real stream
// parser and transport: the same events the page folds while a reply streams.
import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { createScriptedChat } from "@/backend/fake"
import { applyEvent, endTurn, type LiveTurn, startTurn, stopTurn, workingLabel } from "./machine"

const golden = (name: string) =>
	readFileSync(new URL(`../../../fixtures/sse/${name}.sse`, import.meta.url), "utf8")

/** Plays one golden turn and returns the turn after every event, then after the end. */
async function play(name: string, clientTurnId = "ct_1") {
	const chat = createScriptedChat(() => golden(name))
	let turn: LiveTurn = startTurn({ message: "Plan Friday", clientTurnId }, 0)
	const states: LiveTurn[] = []
	const end = await chat.send(
		{ message: "Plan Friday", clientTurnId },
		{
			onEvent(event) {
				turn = applyEvent(turn, event)
				states.push(turn)
			},
		},
	)
	return { turn: endTurn(turn, end), states }
}

test("a planning turn streams its thinking, a receipt under its run, then the reply", async () => {
	const { turn, states } = await play("planMealTurn")
	expect(states.some((s) => s.tool === "planMeal")).toBe(true)
	expect(turn).toMatchObject({
		phase: "finished",
		runId: "chat_fixture_plan",
		reasoning: "No dinner tonight; Lentil Curry is quick and varied.",
		text: "I've put a dinner suggestion on your calendar to review.",
	})
	expect(turn.tool).toBeUndefined()
	expect(turn.changes.map((c) => [c.kind, c.runId, c.slotId])).toEqual([
		["plan_slot", "chat_fixture_plan", "slot_fixture_1"],
	])
})

test("a recommendation arrives as a card with the accept it carries", async () => {
	const { turn } = await play("recommendationTurn")
	expect(turn.results).toHaveLength(1)
	expect(turn.results[0]).toMatchObject({
		title: "Lentil Curry",
		state: "recommended",
		accept: { recommendationId: "agentRecommendations_fixture_1", label: "Use" },
	})
})

test("text arrives in pieces and reads as one reply", async () => {
	const { turn } = await play("conversationalTurn")
	expect(turn.text).toBe("Roasting brings out sweetness in beets — try 200°C for 40 min.")
})

test("a draft shows while the reply is written, starts over with each step, and gives way to it", async () => {
	const { turn, states } = await play("draftedTurn", "ct_draft_1")
	expect(states.flatMap((s) => (s.draft ? [s.draft.text] : []))).toEqual([
		"Let me look at your week.",
		"Thursday is open, and",
		"Thursday is open, and lentil curry would suit it.",
	])
	expect(turn.text).toBe("Thursday is open, and lentil curry would suit it. Want me to add it?")
	expect(turn.draft).toBeUndefined()
	const late = applyEvent(turn, { type: "draft", step: 2, delta: "Late words" })
	expect(late.draft, "nothing is drafted over the checked reply").toBeUndefined()
})

test("a queued turn stays queued after its stream closes: the backend answers it later", async () => {
	const { turn } = await play("queuedSubmitTurn")
	expect(turn).toMatchObject({ phase: "queued", runId: "chat_fixture_queued" })
})

test("a repeated submit is recognised and adds nothing of its own", async () => {
	const { turn } = await play("duplicateSubmitTurn")
	expect(turn).toMatchObject({ phase: "duplicate", runId: "chat_fixture_plan", text: "" })
})

test("a refusal before admission changed nothing and says why", async () => {
	const { turn } = await play("expiredAttachmentSubmitTurn")
	expect(turn.phase).toBe("failed")
	expect(turn.failure).toEqual({
		code: "attachment_expired",
		message: "That photo is no longer ready to send.",
		admitted: false,
	})
})

test("a stream that broke before admission was readable may have run: its retry keeps the turn id", async () => {
	// More broken frames than the parser forgives (src/backend/chat-stream.ts, three).
	const chat = createScriptedChat(() => "data: {not json\n\n".repeat(5))
	let turn: LiveTurn = startTurn({ message: "Add lemons", clientTurnId: "ct_1" }, 0)
	const end = await chat.send(
		{ message: "Add lemons", clientTurnId: "ct_1" },
		{
			onEvent(event) {
				turn = applyEvent(turn, event)
			},
		},
	)
	expect(turn.failure, "the stream raised its own failure first").toMatchObject({
		code: "malformed_stream",
	})
	expect(endTurn(turn, end)).toMatchObject({
		phase: "failed",
		failure: { code: "malformed_stream", admitted: false, uncertain: true },
	})
})

test("planning and lifecycle signals do not disturb the turn", async () => {
	for (const name of ["planningSignalTurn", "lifecycleTraceTurn"]) {
		const { turn } = await play(name)
		expect(turn.phase).toBe("finished")
		expect(turn.failure).toBeUndefined()
	}
})

test("an error after the reply started may have changed things", () => {
	let turn = startTurn({ message: "Plan Friday", clientTurnId: "ct_1" }, 0)
	turn = applyEvent(turn, { type: "turn", runId: "r1", clientTurnId: "ct_1" })
	turn = applyEvent(turn, { type: "text", id: "t0", delta: "Planning" })
	turn = applyEvent(turn, { type: "error", message: "The agent hit an error." })
	turn = endTurn(turn, { status: "failed", code: "agent_error", message: "x", outcome: "unknown" })
	expect(turn).toMatchObject({
		phase: "failed",
		failure: { admitted: true, message: "The agent hit an error." },
	})
})

test("Stop lets go of a streaming reply, and nothing later moves it", () => {
	let turn = applyEvent(startTurn({ message: "Plan", clientTurnId: "ct_1" }, 0), {
		type: "turn",
		runId: "r1",
		clientTurnId: "ct_1",
	})
	turn = applyEvent(turn, { type: "text", id: "t0", delta: "Half a" })
	turn = stopTurn(turn)
	turn = applyEvent(turn, { type: "text", id: "t0", delta: " reply" })
	turn = endTurn(turn, { status: "aborted", sent: true })
	expect(turn).toMatchObject({ phase: "stopped", text: "Half a" })
})

test("a turn let go before its request left says Not sent, with Retry, never nothing", () => {
	const stopped = endTurn(stopTurn(startTurn({ message: "Plan", clientTurnId: "ct_1" }, 0)), {
		status: "aborted",
		sent: false,
	})
	expect(stopped).toMatchObject({
		phase: "failed",
		failure: { message: "Not sent", admitted: false },
	})
	const cancelled = endTurn(startTurn({ message: "Plan", clientTurnId: "ct_2" }, 0), {
		status: "aborted",
		sent: false,
	})
	expect(cancelled).toMatchObject({ phase: "failed", failure: { message: "Not sent" } })
})

test("two text blocks never run together", () => {
	let turn = startTurn({ message: "Plan", clientTurnId: "ct_1" }, 0)
	turn = applyEvent(turn, { type: "text", id: "t0", delta: "First." })
	turn = applyEvent(turn, { type: "text", id: "t1", delta: "Second." })
	expect(turn.text).toBe("First.\n\nSecond.")
})

test("the working line names the kind of work, and says nothing before any tool runs", () => {
	expect(workingLabel(undefined)).toBeUndefined()
	expect(workingLabel("addShoppingItems")).toBe("Checking the list")
	expect(workingLabel("planMeal")).toBe("Looking at the plan")
	expect(workingLabel("searchRecipes")).toBe("Looking through recipes")
	expect(workingLabel("mystery")).toBe("Working on it")
})
