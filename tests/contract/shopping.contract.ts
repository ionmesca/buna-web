// toggle_shopping_item and undo_run against the local backend (P0.3; S4 adds the other writes below): the real toggleItem answer carries
// the run id we sent, Undo reverses it, and a stale version gets the conflict copy. Leaves the
// item as it found it.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api, ERROR_COPY } from "@/backend"
import { pantryListSchema } from "@/backend/schemas/pantry"
import { activeListSchema } from "@/backend/schemas/shopping"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`shopping contract skipped: ${skip}`)

describe.skipIf(skip !== null)("shopping on the local backend", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	const firstItem = async () => {
		const list = activeListSchema.parse(
			await app.client.query(api.shoppingLists.getActiveListByHousehold, {}),
		)
		const item = list?.items[0]
		if (!item) throw new Error("the local test household has no shopping item; seed one first")
		return item
	}

	test("a check lands under our run id, and Undo puts it back", async () => {
		const item = await firstItem()
		const result = await app.runner.run(
			"toggle_shopping_item",
			{ itemId: item._id, checked: !item.checked },
			{ source: "test", operationId: `contract-${Date.now()}` },
		)
		expect(result).toMatchObject({ ok: true, runId: result.operationId })
		expect((await firstItem()).checked).toBe(!item.checked)
		if (!result.ok || !result.runId) throw new Error("no run id")
		const undone = await app.runner.run("undo_run", { runId: result.runId }, { source: "test" })
		expect(undone).toMatchObject({ ok: true })
		expect((await firstItem()).checked).toBe(item.checked)
	})

	test("a stale version is refused with the conflict copy and changes nothing", async () => {
		const item = await firstItem()
		const stale = await app.runner.run(
			"toggle_shopping_item",
			{ itemId: item._id, checked: !item.checked, expectedVersion: item.version - 1 },
			{ source: "test" },
		)
		expect(stale).toMatchObject({
			ok: false,
			code: "version_conflict",
			message: ERROR_COPY.conflict,
			outcome: "rejected",
		})
		expect((await firstItem()).checked).toBe(item.checked)
	})
})

// S4: the rest of the list and pantry writes. Each scenario creates what it changes under a unique
// name and takes it back, so the seeded lane is left as it was found.
describe.skipIf(skip !== null)("shopping and pantry writes on the local backend", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	const unique = (name: string) => `${name} ${Date.now().toString(36)}`
	// The backend stores names folded to lower case (normalizeShoppingName) and keeps what was
	// typed only as an optional display name, so a row is found by its folded name.
	const named = (name: string) => (row: { name: string; displayName?: string }) =>
		[row.name, row.displayName].some((value) => value?.toLowerCase() === name.toLowerCase())
	const run = (name: string, input: unknown) => app.runner.run(name, input, { source: "test" })
	const list = async () =>
		activeListSchema.parse(await app.client.query(api.shoppingLists.getActiveListByHousehold, {}))
	const pantry = async () =>
		pantryListSchema.parse(await app.client.query(api.pantryItems.listItems, {})).items
	const undo = async (result: Awaited<ReturnType<typeof run>>) => {
		if (!result.ok || !result.runId) throw new Error(`no run id: ${JSON.stringify(result)}`)
		return run("undo_run", { runId: result.runId })
	}

	test("add, check, clear and Undo each answer under our run id", async () => {
		const name = unique("Contract oats")
		const added = await run("add_shopping_item", { name })
		expect(added).toMatchObject({ ok: true, runId: added.operationId })
		const row = (await list())?.items.find(named(name))
		if (!row) throw new Error("the added item is not on the list")
		expect(await run("toggle_shopping_item", { itemId: row._id, checked: true })).toMatchObject({
			ok: true,
		})
		const cleared = await run("clear_checked_items", { itemIds: [row._id] })
		expect(cleared).toMatchObject({ ok: true, summary: "Cleared 1 item" })
		expect((await list())?.items.some((item) => item._id === row._id)).toBe(false)
		expect(await undo(cleared)).toMatchObject({ ok: true })
		expect((await list())?.items.find((item) => item._id === row._id)?.checked).toBe(true)
		const removed = await run("delete_shopping_item", { itemId: row._id })
		expect(removed).toMatchObject({ ok: true })
		expect((await list())?.items.some((item) => item._id === row._id)).toBe(false)
	})

	test("a pantry item is added, re-graded and removed, and Undo brings it back", async () => {
		const name = unique("Contract tahini")
		expect(await run("add_pantry_items", { items: [{ name }] })).toMatchObject({ ok: true })
		const row = (await pantry()).find(named(name))
		if (!row) throw new Error("the added pantry item is missing")
		expect(
			await run("update_pantry_item", { itemId: row._id, patch: { confidence: "staple" } }),
		).toMatchObject({ ok: true })
		const removed = await run("remove_pantry_item", { itemId: row._id })
		expect(removed).toMatchObject({ ok: true })
		expect((await pantry()).some((item) => item._id === row._id)).toBe(false)
		expect(await undo(removed)).toMatchObject({ ok: true })
		expect((await pantry()).find((item) => item._id === row._id)?.confidence).toBe("staple")
		await run("remove_pantry_item", { itemId: row._id })
	})

	test("I'm out moves a staple to the list under one run, and Undo puts both back", async () => {
		const name = unique("Contract saffron")
		expect(
			await run("add_pantry_items", { items: [{ name, confidence: "staple" }] }),
		).toMatchObject({ ok: true })
		const staple = (await pantry()).find(named(name))
		if (!staple) throw new Error("the staple is missing")
		const moved = await run("pantry_out", { pantryItemId: staple._id, name })
		expect(moved).toMatchObject({ ok: true, summary: `Moved ${name} to list` })
		expect((await pantry()).some((item) => item._id === staple._id)).toBe(false)
		expect((await list())?.items.some(named(name))).toBe(true)
		expect(await undo(moved)).toMatchObject({ ok: true })
		expect((await pantry()).some((item) => item._id === staple._id)).toBe(true)
		expect((await list())?.items.some(named(name))).toBe(false)
		await run("remove_pantry_item", { itemId: staple._id })
	})
})
