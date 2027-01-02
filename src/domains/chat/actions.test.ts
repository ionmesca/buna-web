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
	type ScriptedReply,
	scriptedTurns,
	seedChat,
	suggestToday,
} from "../../../fixtures/household/chat"
import { chatActions } from "./index"
import { threadRows } from "./rows"
import { bindChatStore, undoChatRun } from "./session"
import { enterChatScope } from "./status"

async function setup(
	options: { replies?: ScriptedReply[]; transport?: ChatTransport; seed?: boolean } = {},
) {
	const fake = createFakeBackend({ now: () => FAKE_NOW })
	const seeded = options.seed === false ? null : seedChat(fake.db, seedHousehold(fake.db), FAKE_NOW)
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
	return { fake, store, runner, thread, settle, seeded }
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
	expect(live.map((r) => r.kind)).toEqual(["user", "reply", "changes"])
	expect(live[0]).toMatchObject({ pending: true })

	release()
	await settle()
	const landed = thread().slice(-3)
	// The durable rows take the live rows' places under the same keys: nothing remounts.
	expect(landed.map((r) => r.key)).toEqual(live.map((r) => r.key))
	expect(landed[0]).toMatchObject({ pending: false })
	expect(landed[1]).toMatchObject({ text: "Milk is on the list." })

	const milk = () =>
		fake.db.all("shoppingItems").filter((i) => i.name === "milk" && i.archivedAt === undefined)
	expect(milk(), "the receipt's milk is on the list").toHaveLength(1)
	expect(fake.db.all("mealSlots").filter((s) => s.title === undefined)).toEqual([])

	const undone = await undoChatRun(run(runner), store, "run_ct_milk")
	expect(undone).toMatchObject({ ok: true })
	expect(thread().at(-1)).toMatchObject({ kind: "changes", undone: true, undoing: false })
	expect(milk(), "Undo takes it off again").toEqual([])
})

test("every seeded receipt's Undo works, so the demo never answers nothing to undo", async () => {
	const { runner, store, fake } = await setup()
	expect(await undoChatRun(run(runner), store, CHAT_RUNS.basil)).toMatchObject({ ok: true })
	expect(fake.db.all("shoppingItems").find((i) => i.name === "basil")?.archivedAt).toBeDefined()
	expect(await undoChatRun(run(runner), store, CHAT_RUNS.twoDinners)).toMatchObject({ ok: true })
})

test("an Undo already taken elsewhere still settles the card as undone", async () => {
	const { runner, store, thread } = await setup()
	await undoChatRun(run(runner), store, CHAT_RUNS.twoDinners)
	const second = await undoChatRun(run(runner), store, CHAT_RUNS.twoDinners)
	expect(second).toMatchObject({ ok: false, code: "nothing_to_undo" })
	const group = thread().find((r) => r.kind === "changes" && r.group.runId === CHAT_RUNS.twoDinners)
	expect(group).toMatchObject({ undone: true })
})

test("accepting a recommendation plans it, lists its groceries, and takes one Undo", async () => {
	const { runner, thread, settle, fake, seeded } = await setup()
	suggestToday(fake.db)
	fake.refresh()
	const recommendationId = seeded?.recommendationId ?? ""
	const accept = () =>
		runner.run("accept_recommendation", { recommendationId }, { source: "pointer" })
	const accepted = await accept()
	expect(accepted).toMatchObject({ ok: true, summary: "Added to plan" })
	const runId = accepted.ok ? (accepted.runId ?? "") : ""
	expect(runId).toMatch(/^accept_/)
	// The seed's basil is already on the list; the curry adds its own three.
	const groceries = () =>
		fake.db
			.all("shoppingItems")
			.filter((i) => i.archivedAt === undefined && i.name !== "basil")
			.map((i) => i.name)
	expect(groceries()).toEqual(["red lentils", "coconut milk", "coriander"])
	await settle()
	const card = thread().find((r) => r.kind === "results")
	const result = card?.kind === "results" ? card.results[0] : undefined
	expect(result).toMatchObject({ state: "accepted" })
	expect(result?.accept).toBeUndefined()
	const receipts = () => thread().filter((r) => r.kind === "changes" && r.group.runId === runId)
	expect(receipts()).toMatchObject([{ group: { showsUndo: true } }])

	// A double tap answers with the first run: one slot, one receipt.
	expect(await accept()).toMatchObject({ ok: true, runId })
	await settle()
	expect(fake.db.all("mealSlots").filter((s) => s.recipeId === seeded?.recipeId)).toHaveLength(1)
	expect(receipts()).toHaveLength(1)

	expect(await runner.run("undo_run", { runId }, { source: "pointer" })).toMatchObject({ ok: true })
	expect(groceries()).toEqual([])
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
	const open = fake.db.all("agentSessions").filter((s) => s.filedAt === undefined)
	expect(open).toEqual([])

	await runner.run("ask_buna", { message: "Hello" }, { source: "pointer" })
	await settle()
	expect(thread().map((r) => r.kind)).toEqual(["user", "reply"])
})

test("Stop is offered only while a reply streams, lets go of it and keeps what was written", async () => {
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
	const stop = chatActions.find((def) => def.name === "stop_reply")
	const offered = () => stop?.available?.({ screen: createScreenContext() }) ?? true
	expect(offered()).toBe(false)
	await runner.run("ask_buna", { message: "Plan Friday" }, { source: "pointer" })
	expect(thread().at(-1)).toMatchObject({ kind: "reply", streaming: true })
	expect(offered()).toBe(true)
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
	expect(offered()).toBe(false)
	expect(await runner.run("stop_reply", {}, { source: "pointer" })).toMatchObject({
		ok: false,
		code: "unavailable",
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
		message: "That photo is no longer ready. Remove it, then choose it again.",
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

test("someone else, or another household, takes over: the live turn goes, its stream is let go and its send answers", async () => {
	let aborted = false
	const transport: ChatTransport = {
		send(_request, { onEvent, signal }) {
			onEvent({ type: "start" })
			return new Promise((resolve) =>
				signal?.addEventListener("abort", () => {
					aborted = true
					resolve({ status: "aborted", sent: true })
				}),
			)
		},
	}
	const { store } = await setup({ transport, seed: false })
	enterChatScope({ user: "users_ana", household: "households_kitchen" })
	store.undoStarted("run_ana")
	const sending = store.send("Something only Ana asks", "turn_ana")
	expect(store.read().turns).toHaveLength(1)
	enterChatScope({ user: "users_chris", household: "households_kitchen" })
	expect(store.read()).toMatchObject({ turns: [], undoing: new Set() })
	expect(aborted).toBe(true)
	await expect(sending).resolves.toMatchObject({ admitted: false })
	// Ana's Undo answering late marks nothing in Chris's Chat.
	store.undoEnded("run_ana", true)
	expect(store.read().undone).toEqual(new Set())
})

test("the demo saves a question at once, and Stop settles it as the backend does", async () => {
	const fake = createFakeBackend({ now: () => FAKE_NOW })
	const chat = createScriptedChat(scriptedTurns(fake.client, [{ reply: "Soup." }], true), {
		paced: true,
	})
	const saved = () => fake.db.all("agentChatMessages").map((m) => m.executionState)
	const stop = new AbortController()
	const turn = chat.send(
		{ message: "Dinner?", clientTurnId: "ct_1" },
		{ onEvent: () => {}, signal: stop.signal },
	)
	await expect.poll(saved).toEqual(["running"])
	stop.abort()
	expect(await turn).toEqual({ status: "aborted", sent: true })
	await expect.poll(saved).toEqual(["settled"])
})
