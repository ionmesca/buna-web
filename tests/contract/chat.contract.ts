// Chat against the local backend with the fake model (scripts/fake-openai.ts; nothing is spent):
// a typed turn streams over the real SSE transport and lands in agent/chat:listMessages under our
// clientTurnId and its run; the same turn sent again is recognised, not asked twice; one Undo
// reverses the run; New chat files the sitting to History. The fake model answers "shopping"
// with addShoppingItems, so the turn has a receipt to undo.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api, type ChatTransport } from "@/backend"
import { createChatTransport } from "@/backend/chat-stream"
import { chatPageSchema, chatStatusSchema, sessionListSchema } from "@/backend/schemas/chat"
import { isActive } from "@/domains/chat/machine"
import { threadRows } from "@/domains/chat/rows"
import { bindChatStore, type ChatStore, undoChatRun } from "@/domains/chat/session"
import { type ContractApp, contractApp, contractSkipReason, LOCAL_SITE, signIn } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`chat contract skipped: ${skip}`)

const ORIGIN = "http://localhost:5173"

describe.skipIf(skip !== null)("chat on the local backend", () => {
	let app: ContractApp
	let store: ChatStore
	const clientTurnId = crypto.randomUUID()

	beforeAll(async () => {
		app = await contractApp()
		const jwt = await signIn()
		const transport: ChatTransport = createChatTransport({
			siteUrl: LOCAL_SITE,
			getToken: async () => jwt,
			fetch: ((input: RequestInfo | URL, init?: RequestInit) =>
				fetch(input, { ...init, headers: { ...init?.headers, origin: ORIGIN } })) as typeof fetch,
		})
		store = bindChatStore(transport)
	})
	afterAll(() => app?.close())

	const page = async () =>
		chatPageSchema.parse(await app.client.query(api.agent.chat.listMessages, { limit: 100 }))

	async function until<T>(read: () => Promise<T | undefined>, ms = 20_000): Promise<T> {
		const end = Date.now() + ms
		for (;;) {
			const value = await read()
			if (value !== undefined) return value
			if (Date.now() > end) throw new Error("timed out waiting for the backend")
			await new Promise((r) => setTimeout(r, 250))
		}
	}

	test("the agent is on for the local test household", async () => {
		const status = chatStatusSchema.parse(await app.client.query(api.agent.chat.getChatStatus, {}))
		expect(status.enabled).toBe(true)
	})

	test("a typed turn streams, then lands in the thread under our clientTurnId with its receipt", async () => {
		const sent = await app.runner.run(
			"ask_buna",
			{ message: "Add lemons to the shopping list" },
			{ source: "test", operationId: clientTurnId },
		)
		expect(sent).toMatchObject({ ok: true, data: { clientTurnId } })
		await until(async () => (store.read().turns.some(isActive) ? undefined : true))
		const reply = await until(async () => {
			const rows = (await page()).messages
			const asked = rows.find((m) => m.role === "user" && m.clientTurnId === clientTurnId)
			return rows.find((m) => m.role === "assistant" && m.runId && m.runId === asked?.runId)
		})
		expect(reply.appliedActions.map((a) => a.kind)).toContain("add_shopping_items")
		const thread = threadRows({
			page: await page(),
			live: store.read().turns,
			undone: new Set(),
			undoing: new Set(),
			now: Date.now(),
		})
		const group = thread.findLast((r) => r.kind === "changes")
		expect(group).toMatchObject({ group: { showsUndo: true }, undone: false })
	})

	test("the same turn sent again is recognised, not asked twice", async () => {
		const again = await app.runner.run(
			"ask_buna",
			{ message: "Add lemons to the shopping list" },
			{ source: "test", operationId: clientTurnId },
		)
		expect(again).toMatchObject({ ok: true })
		const rows = (await page()).messages.filter((m) => m.clientTurnId === clientTurnId)
		expect(rows).toHaveLength(1)
	})

	test("one Undo reverses the turn's run", async () => {
		const asked = (await page()).messages.find((m) => m.clientTurnId === clientTurnId)
		if (!asked?.runId) throw new Error("the turn has no run id")
		const result = await undoChatRun(
			(name, input) => app.runner.run(name, input, { source: "test" }),
			store,
			asked.runId,
		)
		expect(result).toMatchObject({ ok: true })
		expect(store.read().undone.has(asked.runId)).toBe(true)
	})

	test("New chat files the open sitting to History", async () => {
		const result = await app.runner.run("new_chat", {}, { source: "test" })
		expect(result).toMatchObject({ ok: true, data: { filed: true } })
		const sessions = sessionListSchema.parse(
			await app.client.query(api.agent.sessions.listSessions, {}),
		)
		expect(sessions.some((s) => s.filedAt !== null)).toBe(true)
	})
})
