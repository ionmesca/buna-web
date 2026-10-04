// Chat's actions end to end on the fake backend: a turn streams, its durable rows take over, one
// Undo reverses its run; a recommendation is accepted; New chat files the sitting and clears the
// room; Stop lets go of a reply; a refused turn says why.
import { expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api, type ChatTransport } from "@/backend"
import { createFakeBackend, createScriptedChat, FAKE_NOW } from "@/backend/fake"
import { chatPageSchema } from "@/backend/schemas/chat"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import {
	CHAT_RUNS,
	chatBackendHandlers,
	LENTIL_RECOMMENDATION,
	type ScriptedReply,
	scriptedTurns,
	seedChat,
} from "../../../fixtures/household/chat"
import { chatActions } from "./index"
import { threadRows } from "./rows"
import { bindChatStore, undoChatRun } from "./session"

async function setup(
	options: { replies?: ScriptedReply[]; transport?: ChatTransport; seed?: boolean } = {},
) {
	const fake = createFakeBackend({ now: () => FAKE_NOW, handlers: chatBackendHandlers })
	if (options.seed !== false) seedChat(fake.db, seedHousehold(fake.db), FAKE_NOW)
	const script = scriptedTurns(fake.client, options.replies ?? [])
	const store = bindChatStore(options.transport ?? createScriptedChat(script), () => FAKE_NOW)
	const runner = createRunner({
		registry: createRegistry([...chatActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		chatMounted: () => true,
	})
	const watch = fake.client.watchQuery(api.agent.chat.listMessages, { limit: 100 })
	watch.onUpdate(() => {})
	const thread = () => {
		const { turns, undone, undoing, cutAt } = store.read()
		return threadRows({
			page: chatPageSchema.parse(watch.localQueryResult()),
			live: turns,
			undone,
			undoing,
			...(cutAt !== undefined ? { cutAt } : {}),
			now: FAKE_NOW,
		})
	}
	const settle = async () => {
		await Promise.all(script.persisted)
		await fake.settle()
	}
	await fake.settle()
	return { fake, store, runner, thread, settle }
}

const run =
	(runner: Awaited<ReturnType<typeof setup>>["runner"]) => (name: string, input: unknown) =>
		runner.run(name, input, { source: "pointer" })

test("a sent message streams a reply with a receipt, the durable rows take over, and one Undo reverses the run", async () => {
	const change = { kind: "add_shopping_items", operation: "add", shoppingItems: [{ name: "milk" }] }
	const { runner, store, thread, settle, fake } = await setup({
		replies: [{ reply: "Milk is on the list.", changes: [change] }],
	})
	const release = fake.hold()
	const sent = await runner.run(
		"ask_buna",
		{ message: "  Add milk  " },
		{ source: "pointer", operationId: "ct_milk" },
	)
	expect(sent).toMatchObject({ ok: true, runId: "run_ct_milk", data: { clientTurnId: "ct_milk" } })

	// Before the durable rows land, the live turn shows the bubble, the reply and the receipt.
	const live = thread().slice(-3)
	expect(live.map((r) => [r.kind, r.key.startsWith("live:")])).toEqual([
		["user", true],
		["reply", true],
		["changes", true],
	])

	release()
	await settle()
	const landed = thread().slice(-3)
	expect(landed.map((r) => [r.kind, r.key.startsWith("live:")])).toEqual([
		["user", false],
		["reply", false],
		["changes", false],
	])
	expect(landed[1]).toMatchObject({ text: "Milk is on the list." })

	const undone = await undoChatRun(run(runner), store, "run_ct_milk")
	expect(undone).toMatchObject({ ok: true })
	expect(thread().at(-1)).toMatchObject({ kind: "changes", undone: true, undoing: false })
	expect(
		fake.db.all("changeRows").filter((r) => r.runId === "run_ct_milk" && r.undone),
	).toHaveLength(1)
})

test("an Undo already taken elsewhere still settles the card as undone", async () => {
	const { runner, store, thread } = await setup()
	await undoChatRun(run(runner), store, CHAT_RUNS.twoDinners)
	const second = await undoChatRun(run(runner), store, CHAT_RUNS.twoDinners)
	expect(second).toMatchObject({ ok: false, code: "nothing_to_undo" })
	const group = thread().find((r) => r.kind === "changes" && r.group.runId === CHAT_RUNS.twoDinners)
	expect(group).toMatchObject({ undone: true })
})

test("accepting a recommendation puts it on the plan with its own receipt and Undo", async () => {
	const { runner, thread, settle } = await setup()
	const accepted = await runner.run(
		"accept_recommendation",
		{ recommendationId: LENTIL_RECOMMENDATION },
		{ source: "pointer" },
	)
	expect(accepted).toMatchObject({ ok: true, runId: "accept_1", summary: "Added to the plan" })
	await settle()
	const rows = thread()
	const card = rows.find((r) => r.kind === "results")
	expect(card && card.kind === "results" ? card.results[0] : undefined).toMatchObject({
		state: "accepted",
	})
	expect(card && card.kind === "results" ? card.results[0]?.accept : "absent").toBeUndefined()
	const receipt = rows.find((r) => r.kind === "changes" && r.group.runId === "accept_1")
	expect(receipt).toMatchObject({ group: { showsUndo: true, undoLabel: "Undo this" } })
})

test("a recommendation that is gone says so", async () => {
	const { runner } = await setup()
	const result = await runner.run(
		"accept_recommendation",
		{ recommendationId: "agentRecommendations_missing" },
		{ source: "pointer" },
	)
	expect(result).toMatchObject({ ok: false, outcome: "rejected" })
})

test("New chat files the open sitting to History and leaves an empty room", async () => {
	const { runner, thread, settle, fake } = await setup({ replies: [{ reply: "Fresh start." }] })
	expect(thread().length).toBeGreaterThan(0)
	const result = await runner.run("new_chat", {}, { source: "pointer" })
	expect(result).toMatchObject({ ok: true, data: { filed: true } })
	expect(thread()).toEqual([])
	const filed = fake.db.all("agentSessions").filter((s) => s.filedAt !== undefined)
	expect(filed).toHaveLength(1)

	await runner.run("ask_buna", { message: "Hello" }, { source: "pointer" })
	await settle()
	expect(thread().map((r) => r.kind)).toEqual(["user", "reply"])
})

test("Stop lets go of a streaming reply and keeps what was written", async () => {
	let release: (end: { status: "aborted"; sent: boolean }) => void = () => {}
	const transport: ChatTransport = {
		send(request, { onEvent, signal }) {
			onEvent({ type: "turn", runId: "r_stop", clientTurnId: request.clientTurnId })
			onEvent({ type: "text", id: "t0", delta: "Let me think about Friday" })
			return new Promise((resolve) => {
				release = resolve
				signal?.addEventListener("abort", () => resolve({ status: "aborted", sent: true }))
			})
		},
	}
	const { runner, thread } = await setup({ transport, seed: false })
	await runner.run("ask_buna", { message: "Plan Friday" }, { source: "pointer" })
	expect(thread().at(-1)).toMatchObject({ kind: "reply", streaming: true })
	expect(await runner.run("stop_reply", {}, { source: "pointer" })).toMatchObject({
		ok: true,
		summary: "Stopped",
	})
	await Promise.resolve()
	expect(thread().at(-1)).toMatchObject({
		kind: "reply",
		text: "Let me think about Friday",
		streaming: false,
		interrupted: true,
	})
	release({ status: "aborted", sent: true })
	expect(await runner.run("stop_reply", {}, { source: "pointer" })).toMatchObject({
		summary: "Nothing to stop",
	})
})

test("a turn the backend refuses before running reports why and changes nothing", async () => {
	const transport: ChatTransport = {
		async send(request, { onEvent }) {
			onEvent({
				type: "admission-error",
				code: "attachment_expired",
				clientTurnId: request.clientTurnId,
			})
			return { status: "failed", code: "attachment_expired", message: "x", outcome: "rejected" }
		},
	}
	const { runner, thread } = await setup({ transport, seed: false })
	const result = await runner.run("ask_buna", { message: "Look at this" }, { source: "pointer" })
	expect(result).toMatchObject({
		ok: false,
		code: "attachment_expired",
		message: "That photo is no longer ready to send.",
	})
	expect(thread().at(-1)).toMatchObject({ kind: "failed", retry: "Look at this" })
})

test("an empty or too long message never leaves", async () => {
	const { runner } = await setup({ seed: false })
	expect(await runner.run("ask_buna", { message: "   " }, { source: "pointer" })).toMatchObject({
		ok: false,
		code: "invalid_input",
		outcome: "not_sent",
	})
	expect(
		await runner.run("ask_buna", { message: "x".repeat(2001) }, { source: "pointer" }),
	).toMatchObject({
		ok: false,
		outcome: "not_sent",
	})
})
