// The runner's contract (plan 1.8), on the fake backend: what a person or an agent is told for each
// way a run can end, and that a run never claims a success it did not get. Sample actions with the
// real optimistic update live in src/domains/shopping/actions.test.ts.
import { expect, test, vi } from "vitest"
import { z } from "zod"
import { api, ERROR_COPY, type Id } from "@/backend"
import {
	createFakeBackend,
	createFakeClock,
	type FakeBackend,
	fakeDomainError,
	fakeHandlers,
} from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../fixtures/household"
import { seedShopping } from "../../fixtures/household/shopping"
import { type Ack, PENDING_AFTER_MS } from "./acknowledge"
import { type ActionDef, defineAction, fromWrite } from "./define"
import { createRegistry } from "./registry"
import { type ActionResult, createRunner, type RunnerDeps } from "./runner"
import { undoRun } from "./undo-run"

const SOURCES = ["pointer", "keyboard", "palette", "plus", "voice", "test", "webmcp"] as const

const toggleInput = z
	.object({ itemId: z.string(), checked: z.boolean(), expectedVersion: z.number().optional() })
	.strict()

function toggleDef(overrides: Partial<ActionDef<typeof toggleInput>> = {}) {
	return defineAction({
		name: "check_item",
		title: "Check off an item",
		description: "Use when an item is in the cart.",
		phase: "shop",
		input: toggleInput,
		effect: "write",
		risk: "benign-write",
		confirm: "none",
		idempotent: "natural",
		load: async () => ({
			default: {
				async run(ctx, input) {
					const raw = await ctx.backend.mutation(api.shoppingItems.toggleItem, {
						itemId: input.itemId as Id<"shoppingItems">,
						checked: input.checked,
						expectedVersion: input.expectedVersion,
						changeRunId: ctx.operationId,
					})
					return fromWrite(raw, input.checked ? "Checked off" : "Back on the list")
				},
			},
		}),
		...overrides,
	})
}

const logInput = z.object({ recipeId: z.string() }).strict()
const logCook = defineAction({
	name: "log_cook",
	title: "Mark as cooked",
	description: "Use when the household cooked a recipe outside the Plan.",
	phase: "cook",
	input: logInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "key",
	load: async () => ({
		default: {
			async run(ctx, input) {
				const raw = await ctx.backend.mutation(api.cookLogs.createManualLog, {
					recipeId: input.recipeId as Id<"recipes">,
					idempotencyKey: ctx.operationId,
				})
				return fromWrite(raw, "Marked as cooked")
			},
		},
	}),
})

/** createManualLog as the backend runs it: one log per idempotency key. */
const handlers = {
	...fakeHandlers,
	"cookLogs:createManualLog": (
		ctx: { db: FakeBackend["db"] },
		args: { recipeId: string; idempotencyKey?: string },
	) => {
		const existing = ctx.db
			.all("cookLogs")
			.find((row) => row.idempotencyKey === args.idempotencyKey)
		if (existing) return { eventId: existing._id, deduped: true }
		return { eventId: ctx.db.insert("cookLogs", { ...args }) }
	},
}

function setup(defs: ActionDef[], deps: Partial<RunnerDeps> = {}) {
	const fake = createFakeBackend({ handlers })
	const household = seedHousehold(fake.db)
	const shopping = seedShopping(fake.db, household)
	const acks: Ack[] = []
	const runner = createRunner({
		registry: createRegistry([...defs, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		acks: { show: (ack) => acks.push(ack) },
		...deps,
	})
	const checked = (id: string) => fake.db.get(id)?.checked
	return { fake, runner, acks, items: shopping.items, checked }
}

const plainJson = (result: ActionResult) => JSON.parse(JSON.stringify(result))

test("a write that lands returns its summary, its run id and the operation id, as plain JSON", async () => {
	const { runner, items, checked } = setup([toggleDef()])
	const result = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", operationId: "op-1" },
	)
	expect(result).toEqual({ ok: true, summary: "Checked off", runId: "op-1", operationId: "op-1" })
	expect(plainJson(result)).toEqual(result)
	expect(checked(items.limes)).toBe(true)
})

test("whoever listens for finished actions hears of what a person did and worked, and only that", async () => {
	const { runner, items } = setup([toggleDef()])
	runner.onDone = vi.fn()
	const input = { itemId: items.limes, checked: true }
	await runner.run("check_item", { ...input, checked: "yes" }, { source: "pointer" })
	expect(runner.onDone).not.toHaveBeenCalled()
	await runner.run("check_item", input, { source: "webmcp" })
	expect(runner.onDone).not.toHaveBeenCalled()
	await runner.run("check_item", input, { source: "pointer" })
	expect(runner.onDone).toHaveBeenCalledExactlyOnceWith("check_item", input)
})

test("unknown names, invalid input and unavailable actions are refused before anything is sent", async () => {
	const { runner, items, checked } = setup([toggleDef({ name: "hidden", available: () => false })])
	const unknown = await runner.run("no_such_action", {}, { source: "webmcp" })
	expect(unknown).toMatchObject({ ok: false, code: "unknown_action", outcome: "not_sent" })

	const invalid = await runner.run(
		"hidden",
		{ itemId: items.limes, checked: "yes", extra: 1 },
		{ source: "webmcp" },
	)
	expect(invalid).toMatchObject({ ok: false, code: "invalid_input", outcome: "not_sent" })

	const unavailable = await runner.run(
		"hidden",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	expect(unavailable).toMatchObject({ ok: false, code: "unavailable", outcome: "not_sent" })
	expect(checked(items.limes)).toBe(false)
})

test("aborting before the write leaves reports not_sent, and nothing is written", async () => {
	const { runner, fake, items, checked } = setup([toggleDef()])
	const controller = new AbortController()
	controller.abort()
	const before = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", signal: controller.signal },
	)
	expect(before).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })

	// Aborted while the handler is still reading, before its write leaves.
	const readsFirst = toggleDef({
		name: "read_then_check",
		load: async () => ({
			default: {
				async run(ctx, input) {
					await ctx.backend.query(api.shoppingLists.getActiveListByHousehold, {})
					const raw = await ctx.backend.mutation(api.shoppingItems.toggleItem, {
						itemId: input.itemId as Id<"shoppingItems">,
						checked: input.checked,
					})
					return fromWrite(raw, "Checked off")
				},
			},
		}),
	})
	const second = setup([readsFirst])
	const release = second.fake.hold()
	const late = new AbortController()
	const pending = second.runner.run(
		"read_then_check",
		{ itemId: second.items.limes, checked: true },
		{ source: "keyboard", signal: late.signal },
	)
	late.abort()
	release()
	expect(await pending).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })
	await second.fake.settle()
	expect(second.checked(second.items.limes)).toBe(false)
	await fake.settle()
	expect(checked(items.limes)).toBe(false)
})

test("aborting after the write left reports unknown, never success, even when the write lands", async () => {
	const { runner, fake, items, checked } = setup([toggleDef()])
	const release = fake.hold()
	const controller = new AbortController()
	const pending = runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", signal: controller.signal },
	)
	await vi.waitFor(() => expect(fake.client.connectionState().hasInflightRequests).toBe(true))
	controller.abort()
	const result = await pending
	expect(result).toMatchObject({
		ok: false,
		code: "unknown_outcome",
		message: ERROR_COPY.unknown,
		outcome: "unknown",
	})
	release()
	await fake.settle()
	expect(checked(items.limes)).toBe(true)
})

test("a lost answer is unknown; an action without idempotency is not retried", async () => {
	const { runner, fake, items, checked } = setup([toggleDef({ idempotent: "none" })])
	fake.dropNextAnswer("shoppingItems:toggleItem")
	const result = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	expect(result).toMatchObject({ ok: false, outcome: "unknown", message: ERROR_COPY.unknown })
	expect(checked(items.limes)).toBe(true)
})

test("an idempotent write whose answer was lost is retried once with the same operation id, and lands once", async () => {
	const { runner, fake } = setup([logCook])
	fake.dropNextAnswer("cookLogs:createManualLog")
	const result = await runner.run(
		"log_cook",
		{ recipeId: "recipes_9" },
		{ source: "pointer", operationId: "op-cook" },
	)
	expect(result).toMatchObject({ ok: true, summary: "Marked as cooked", operationId: "op-cook" })
	expect(fake.db.all("cookLogs").map((row) => row.idempotencyKey)).toEqual(["op-cook"])
})

test("a stale version gets the conflict copy, and a short server refusal is shown as is", async () => {
	const { runner, fake, items, checked } = setup([toggleDef()])
	const stale = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true, expectedVersion: 1 },
		{ source: "pointer" },
	)
	expect(stale).toMatchObject({
		ok: false,
		code: "version_conflict",
		message: ERROR_COPY.conflict,
		outcome: "rejected",
	})
	fake.failNext(
		"shoppingItems:toggleItem",
		fakeDomainError("not_found", "That item is no longer on the list."),
	)
	const gone = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	expect(gone).toMatchObject({
		ok: false,
		code: "not_found",
		message: "That item is no longer on the list.",
		outcome: "rejected",
	})
	expect(checked(items.limes)).toBe(false)
})

test("the runner never throws: a handler that breaks before sending, or a failed load, is not_sent with calm copy", async () => {
	const broken = toggleDef({
		name: "broken",
		load: async () => ({
			default: {
				run: async () => {
					throw new Error("undefined is not a function")
				},
			},
		}),
	})
	const missing = toggleDef({
		name: "missing",
		load: () => Promise.reject(new TypeError("Failed to fetch dynamically imported module")),
	})
	const { runner, items } = setup([broken, missing])
	const input = { itemId: items.limes, checked: true }
	expect(await runner.run("broken", input, { source: "pointer" })).toMatchObject({
		ok: false,
		code: "server_error",
		message: ERROR_COPY.generic,
		outcome: "not_sent",
	})
	expect(await runner.run("missing", input, { source: "pointer" })).toMatchObject({
		ok: false,
		code: "load_failed",
		message: ERROR_COPY.generic,
		outcome: "not_sent",
	})
})

test("code gone after a deploy goes to the updated host, which says it once; other failures stay calm", async () => {
	const gone = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"))
	const missing = toggleDef({ name: "missing", load: gone })
	const flaky = toggleDef({ name: "flaky", load: () => Promise.reject(new Error("boom")) })
	const handed: string[] = []
	const { runner, items, acks } = setup([missing, flaky], {
		updated: ({ def, input, source }) => {
			handed.push(`${def.name}:${source}:${JSON.stringify(input)}`)
			return true
		},
	})
	const input = { itemId: items.limes, checked: true }
	expect(await runner.run("missing", input, { source: "pointer" })).toMatchObject({
		ok: false,
		code: "app_updated",
		outcome: "not_sent",
	})
	expect(handed).toEqual([`missing:pointer:${JSON.stringify(input)}`])
	expect(acks).toEqual([])
	// Not a missing chunk: the host is not asked, and the usual toast says it.
	expect(await runner.run("flaky", input, { source: "pointer" })).toMatchObject({
		code: "load_failed",
		message: ERROR_COPY.generic,
	})
	expect(handed).toEqual([`missing:pointer:${JSON.stringify(input)}`])
	expect(acks.map((ack) => ack.message)).toEqual([ERROR_COPY.generic])
})

test("a handler that fails to load once (a dropped connection) loads on the second ask", async () => {
	let asks = 0
	const real = toggleDef().load
	const once = toggleDef({
		load: () => (++asks === 1 ? Promise.reject(new TypeError("Load failed")) : real()),
	})
	const { runner, items, checked } = setup([once])
	const result = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	expect(result).toMatchObject({ ok: true, summary: "Checked off" })
	expect(checked(items.limes)).toBe(true)
})

test("a dialog action cancelled from any source is not sent; without a dialog host it never runs", async () => {
	let answer = false
	const asked: string[] = []
	const { runner, items, checked } = setup([toggleDef({ name: "big_check", confirm: "dialog" })], {
		confirm: async ({ def, source }) => {
			asked.push(`${def.name}:${source}`)
			return answer
		},
	})
	const input = { itemId: items.limes, checked: true }
	for (const source of SOURCES)
		expect(await runner.run("big_check", input, { source })).toMatchObject({
			ok: false,
			code: "cancelled",
			outcome: "not_sent",
		})
	expect(asked).toEqual(SOURCES.map((source) => `big_check:${source}`))
	expect(checked(items.limes)).toBe(false)

	answer = true
	expect(await runner.run("big_check", input, { source: "webmcp" })).toMatchObject({ ok: true })
	expect(checked(items.limes)).toBe(true)

	const hostless = setup([toggleDef({ name: "big_check", confirm: "dialog" })], {
		confirm: undefined,
	})
	expect(
		await hostless.runner.run(
			"big_check",
			{ itemId: hostless.items.limes, checked: true },
			{ source: "pointer" },
		),
	).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })
})

test("an undoable write is acknowledged with Undo bound to undo_run, and running it reverses the write", async () => {
	const { runner, acks, items, checked } = setup([toggleDef({ confirm: "undo" })])
	const result = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", operationId: "op-undo" },
	)
	expect(result.ok).toBe(true)
	const ack = acks.at(-1)
	expect(ack).toEqual({
		kind: "success",
		operationId: "op-undo",
		message: "Checked off",
		undo: { name: "undo_run", input: { runId: "op-undo" } },
	})
	if (!ack?.undo) throw new Error("no undo offered")
	const undone = await runner.run(ack.undo.name, ack.undo.input, { source: "pointer" })
	expect(undone).toMatchObject({ ok: true })
	expect(checked(items.limes)).toBe(false)

	const again = await runner.run(ack.undo.name, ack.undo.input, { source: "pointer" })
	expect(again).toMatchObject({ ok: false, code: "nothing_to_undo", outcome: "rejected" })
})

test("an abort while a handler's code loads cancels the run before the handler starts", async () => {
	let release = () => {}
	const loaded = new Promise<void>((resolve) => {
		release = resolve
	})
	let started = false
	const { runner, items } = setup([
		toggleDef({
			load: async () => {
				await loaded
				return {
					default: {
						async run() {
							started = true
							return { ok: true as const, summary: "Checked off" }
						},
					},
				}
			},
		}),
	])
	const controller = new AbortController()
	const running = runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", signal: controller.signal },
	)
	controller.abort()
	release()
	expect(await running).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })
	expect(started).toBe(false)
})

test("while Chat is mounted, only a run Chat shows stands down on success; a change made elsewhere keeps its Undo; failures always show", async () => {
	let chatMounted = true
	const { runner, acks, fake, items } = setup([toggleDef({ confirm: "undo" })], {
		chatMounted: () => chatMounted,
	})
	// Ask docked beside the list, and the person changes the list itself: Undo is offered.
	await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", operationId: "op-list" },
	)
	expect(acks).toEqual([
		{
			kind: "success",
			operationId: "op-list",
			message: "Checked off",
			undo: { name: "undo_run", input: { runId: "op-list" } },
		},
	])
	// A run Chat shows (a card's Use, a receipt's Undo): the thread says it.
	await runner.run(
		"check_item",
		{ itemId: items.limes, checked: false },
		{ source: "pointer", shownIn: "chat" },
	)
	expect(acks).toHaveLength(1)
	fake.failNext("shoppingItems:toggleItem", fakeDomainError("not_found", "That item is gone."))
	await runner.run(
		"check_item",
		{ itemId: items.tortillas, checked: true },
		{ source: "pointer", operationId: "op-fail", shownIn: "chat" },
	)
	expect(acks.at(-1)).toEqual({
		kind: "failure",
		operationId: "op-fail",
		message: "That item is gone.",
	})
	// Chat closed before the answer came: nothing on screen says it, so the acknowledgement does.
	chatMounted = false
	await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", operationId: "op-closed", shownIn: "chat" },
	)
	expect(acks.at(-1)).toMatchObject({ kind: "success", operationId: "op-closed" })
	// A step of something bigger: the screen goes on by itself, whoever else is there.
	const before = acks.length
	await runner.run(
		"check_item",
		{ itemId: items.limes, checked: false },
		{ source: "pointer", shownIn: "screen" },
	)
	expect(acks).toHaveLength(before)
})

test("a form that shows its own error says it once: no failure toast for that run, success unchanged", async () => {
	const { runner, acks, fake, items } = setup([toggleDef({ confirm: "undo" })])
	fake.failNext("shoppingItems:toggleItem", fakeDomainError("not_found", "That item is gone."))
	const failed = await runner.run(
		"check_item",
		{ itemId: items.tortillas, checked: true },
		{ source: "pointer", failureShown: "inline" },
	)
	expect(failed).toMatchObject({ ok: false, message: "That item is gone." })
	expect(acks).toEqual([])
	await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", failureShown: "inline" },
	)
	expect(acks.map((ack) => ack.kind)).toEqual(["success"])
})

test("an action that asks first is not under way, and says nothing, until the answer is yes", async () => {
	const clock = createFakeClock()
	let answer = (_yes: boolean) => {}
	const { runner, acks, fake, items } = setup([toggleDef({ confirm: "dialog" })], {
		clock,
		confirm: () =>
			new Promise<boolean>((resolve) => {
				answer = resolve
			}),
	})
	let started = 0
	const run = () =>
		runner.run(
			"check_item",
			{ itemId: items.limes, checked: true },
			{ source: "pointer", operationId: "op-asked", onStart: () => started++ },
		)
	const declined = run()
	clock.advance(PENDING_AFTER_MS * 10)
	expect([started, acks]).toEqual([0, []])
	answer(false)
	await declined
	expect([started, acks]).toEqual([0, []])

	const release = fake.hold()
	const agreed = run()
	answer(true)
	await vi.waitFor(() => expect(fake.client.connectionState().hasInflightRequests).toBe(true))
	expect(started).toBe(1)
	clock.advance(PENDING_AFTER_MS)
	expect(acks.map((ack) => ack.kind)).toEqual(["pending"])
	release()
	await agreed
	expect(acks.map((ack) => ack.kind)).toEqual(["pending", "success"])
})

test("a slow acknowledged write shows a neutral pending line, then its answer; a quick one shows only the answer", async () => {
	const clock = createFakeClock()
	const { runner, acks, fake, items } = setup([toggleDef({ confirm: "undo" })], { clock })
	const release = fake.hold()
	const slow = runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", operationId: "op-slow" },
	)
	await vi.waitFor(() => expect(fake.client.connectionState().hasInflightRequests).toBe(true))
	clock.advance(PENDING_AFTER_MS)
	expect(acks).toEqual([{ kind: "pending", operationId: "op-slow", message: "Saving…" }])
	release()
	await slow
	expect(acks.map((ack) => ack.kind)).toEqual(["pending", "success"])

	acks.length = 0
	await runner.run(
		"check_item",
		{ itemId: items.tortillas, checked: true },
		{ source: "pointer", operationId: "op-quick" },
	)
	clock.advance(PENDING_AFTER_MS)
	expect(acks.map((ack) => ack.kind)).toEqual(["success"])
})

test("a retry refused after a lost answer stays unknown: the first attempt may be what changed it", async () => {
	const { runner, fake, items, checked } = setup([toggleDef()])
	const version = fake.db.get(items.limes)?._creationTime
	fake.dropNextAnswer("shoppingItems:toggleItem")
	const result = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true, expectedVersion: version },
		{ source: "pointer" },
	)
	expect(result).toMatchObject({ ok: false, outcome: "unknown", message: ERROR_COPY.unknown })
	expect(checked(items.limes)).toBe(true)
})

test("a handler that refuses before sending anything reports not_sent", async () => {
	const picky = toggleDef({
		name: "picky",
		load: async () => ({
			default: { run: async () => ({ ok: false, code: "reason_required", message: "Say why." }) },
		}),
	})
	const { runner, items } = setup([picky])
	expect(
		await runner.run("picky", { itemId: items.limes, checked: true }, { source: "webmcp" }),
	).toMatchObject({ ok: false, code: "reason_required", outcome: "not_sent" })
})

test("Undo can itself be undone, and a browser agent must say why it undoes", async () => {
	const { runner, items, checked } = setup([toggleDef({ confirm: "undo" })])
	const check = await runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer", operationId: "op-redo" },
	)
	if (!check.ok || !check.runId) throw new Error("no run id")
	const agentless = await runner.run("undo_run", { runId: check.runId }, { source: "webmcp" })
	expect(agentless).toMatchObject({ ok: false, code: "reason_required", outcome: "not_sent" })
	expect(checked(items.limes)).toBe(true)

	const undo = await runner.run(
		"undo_run",
		{ runId: check.runId, reason: "Checked by mistake" },
		{ source: "webmcp" },
	)
	expect(checked(items.limes)).toBe(false)
	if (!undo.ok || !undo.runId) throw new Error("the undo named no inverse run")
	expect(await runner.run("undo_run", { runId: undo.runId }, { source: "pointer" })).toMatchObject({
		ok: true,
	})
	expect(checked(items.limes)).toBe(true)
})

test("a write on a screen drawn from memory waits for the live answer; a read does not", async () => {
	let live = () => {}
	const goingLive = new Promise<void>((resolve) => {
		live = resolve
	})
	const peek = defineAction({
		name: "peek",
		title: "Peek",
		description: "Use when a test reads without writing.",
		phase: "shop",
		input: z.object({}).strict(),
		effect: "read",
		risk: "read",
		confirm: "none",
		idempotent: "natural",
		load: async () => ({ default: { run: async () => ({ ok: true, summary: "Looked" }) } }),
	})
	const { runner, fake, items, checked } = setup([toggleDef(), peek], { live: () => goingLive })
	expect(await runner.run("peek", {}, { source: "test" })).toMatchObject({ ok: true })

	const pending = runner.run(
		"check_item",
		{ itemId: items.limes, checked: true },
		{ source: "pointer" },
	)
	await fake.settle()
	expect(checked(items.limes)).toBe(false)
	live()
	expect(await pending).toMatchObject({ ok: true, summary: "Checked off" })
	expect(checked(items.limes)).toBe(true)
})
