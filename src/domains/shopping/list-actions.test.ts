// The list's writes end to end through the runner on the fake backend: what the person sees at
// once, what lands, and that one Undo takes back exactly one run.

import { describe, expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api, type Id } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { activeListSchema } from "@/backend/schemas/shopping"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import { seedShopping } from "../../../fixtures/household/shopping"
import { shoppingActions } from "./index"

function setup() {
	const fake = createFakeBackend()
	const seeded = seedShopping(fake.db, seedHousehold(fake.db))
	const navigated: string[] = []
	const runner = createRunner({
		registry: createRegistry([...shoppingActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		navigate: (to) => navigated.push(to),
	})
	const watch = fake.client.watchQuery(api.shoppingLists.getActiveListByHousehold, {})
	watch.onUpdate(() => {})
	const shown = () => activeListSchema.parse(watch.localQueryResult() ?? null)?.items ?? []
	const names = () => shown().map((item) => item.name)
	const run = (name: string, input: unknown) => runner.run(name, input, { source: "pointer" })
	const undo = async (result: Awaited<ReturnType<typeof run>>) => {
		if (!result.ok || !result.runId) throw new Error(`no run id: ${JSON.stringify(result)}`)
		return run("undo_run", { runId: result.runId })
	}
	return { fake, seeded, run, undo, shown, names, navigated }
}

describe("adding", () => {
	test("an item lands on the list and Undo takes it off", async () => {
		const { fake, run, undo, names } = setup()
		const added = await run("add_shopping_item", { name: "Oat milk" })
		expect(added).toMatchObject({ ok: true, summary: "Added Oat milk" })
		await fake.settle()
		expect(names()).toContain("Oat milk")
		expect(await undo(added)).toMatchObject({ ok: true })
		await fake.settle()
		expect(names()).not.toContain("Oat milk")
	})

	test("a name already on the list merges and says so", async () => {
		const { run, names } = setup()
		expect(await run("add_shopping_item", { name: "limes" })).toMatchObject({
			ok: true,
			summary: "limes is already on the list",
		})
		expect(names().filter((name) => name.toLowerCase() === "limes")).toHaveLength(1)
	})

	test("a household with no open list gets one", async () => {
		const fake = createFakeBackend()
		seedHousehold(fake.db)
		const runner = createRunner({
			registry: createRegistry(shoppingActions),
			client: fake.client,
			screen: createScreenContext(),
		})
		expect(
			await runner.run("add_shopping_item", { name: "Bread" }, { source: "pointer" }),
		).toMatchObject({ ok: true })
		const list = activeListSchema.parse(
			await fake.client.query(api.shoppingLists.getActiveListByHousehold, {}),
		)
		expect(list?.items.map((item) => item.name)).toEqual(["Bread"])
	})
})

describe("removing one item", () => {
	// The handler reads the active list first (for the list id and the name); in the app that read
	// answers from the screen's live subscription, so the row still leaves at once. The fake
	// answers reads through its latency gate, so this test does not hold the write.
	test("it leaves the list for good, and Undo puts it back", async () => {
		const { fake, seeded, run, undo, names } = setup()
		const removed = await run("delete_shopping_item", { itemId: seeded.items.limes })
		expect(removed).toMatchObject({ ok: true, summary: "Removed Limes" })
		await fake.settle()
		expect(names()).not.toContain("Limes")
		await undo(removed)
		await fake.settle()
		expect(names()).toContain("Limes")
	})
})

describe("clearing checked items", () => {
	test("every checked line goes in one run, and one Undo brings them back still checked", async () => {
		const { fake, run, undo, shown } = setup()
		await fake.settle()
		const before = shown()
			.filter((item) => item.checked)
			.map((item) => item.name)
		expect(before).toHaveLength(3)
		const cleared = await run("clear_checked_shopping_items", {})
		expect(cleared).toMatchObject({ ok: true, summary: "Cleared 3 items" })
		await fake.settle()
		expect(shown().some((item) => item.checked)).toBe(false)
		await undo(cleared)
		await fake.settle()
		expect(
			shown()
				.filter((item) => item.checked)
				.map((item) => item.name),
		).toEqual(before)
	})

	test("a section's Clear takes only that section's checked lines", async () => {
		const { fake, seeded, run, names } = setup()
		const cleared = await run("clear_checked_items", {
			itemIds: [seeded.items.beans, seeded.items.limes],
		})
		expect(cleared).toMatchObject({ ok: true, summary: "Cleared 1 item" })
		await fake.settle()
		expect(names()).not.toContain("Black beans")
		expect(names()).toContain("Limes")
		expect(names()).toContain("Kitchen paper")
	})

	test("a line another member unchecks while Clear is on its way stays on the list", async () => {
		const fake = createFakeBackend()
		const seeded = seedShopping(fake.db, seedHousehold(fake.db))
		// Clear reads the list, then writes. Chris unchecks Black beans in between.
		const client = {
			...fake.client,
			mutation: (async (ref, args, options) => {
				await fake.client.mutation(api.shoppingItems.toggleItem, {
					itemId: seeded.items.beans as Id<"shoppingItems">,
					checked: false,
				})
				return fake.client.mutation(ref, args, options)
			}) as typeof fake.client.mutation,
		}
		const runner = createRunner({
			registry: createRegistry([...shoppingActions, undoRun]),
			client,
			screen: createScreenContext(),
		})
		const cleared = await runner.run("clear_checked_shopping_items", {}, { source: "pointer" })
		expect(cleared).toMatchObject({ ok: true, summary: "Cleared 2 items" })
		const items =
			activeListSchema.parse(
				await fake.client.query(api.shoppingLists.getActiveListByHousehold, {}),
			)?.items ?? []
		expect(items.find((item) => item.name === "Black beans")?.checked).toBe(false)
		expect(items.map((item) => item.name)).not.toContain("Kitchen paper")
	})

	test("with nothing checked, nothing is sent and the person is told", async () => {
		const { seeded, run } = setup()
		expect(await run("clear_checked_items", { itemIds: [seeded.items.limes] })).toMatchObject({
			ok: false,
			code: "nothing_checked",
			outcome: "not_sent",
		})
	})
})

describe("a section's bulk actions", () => {
	test("Mark all checked and Uncheck all set every line in one write", async () => {
		const { fake, seeded, run, shown } = setup()
		const ids = [seeded.items.limes, seeded.items.garlic, seeded.items.paper]
		await run("check_shopping_items", { itemIds: ids, checked: true })
		await fake.settle()
		expect(
			shown()
				.filter((item) => ids.includes(item._id))
				.every((item) => item.checked),
		).toBe(true)
		await run("check_shopping_items", { itemIds: ids, checked: false })
		await fake.settle()
		expect(
			shown()
				.filter((item) => ids.includes(item._id))
				.some((item) => item.checked),
		).toBe(false)
	})

	test("Remove all takes the lines in one run that one Undo reverses", async () => {
		const { fake, seeded, run, undo, names } = setup()
		const removed = await run("remove_shopping_items", {
			itemIds: [seeded.items.tortillas, seeded.items.paper],
		})
		expect(removed).toMatchObject({ ok: true, summary: "Removed 2 items" })
		await fake.settle()
		expect(names()).not.toContain("Corn tortillas")
		expect(names()).not.toContain("Kitchen paper")
		await undo(removed)
		await fake.settle()
		expect(names()).toEqual(expect.arrayContaining(["Corn tortillas", "Kitchen paper"]))
	})

	test("a line that fails partway keeps the Undo for the ones already removed", async () => {
		const fake = createFakeBackend()
		const seeded = seedShopping(fake.db, seedHousehold(fake.db))
		// Remove all writes only deleteItem, one per line: the second write is the second line.
		let writes = 0
		const client = {
			...fake.client,
			mutation: ((ref, args, options) => {
				if (++writes === 2) return Promise.reject(new Error("Connection lost"))
				return fake.client.mutation(ref, args, options)
			}) as typeof fake.client.mutation,
		}
		const runner = createRunner({
			registry: createRegistry([...shoppingActions, undoRun]),
			client,
			screen: createScreenContext(),
		})
		const removed = await runner.run(
			"remove_shopping_items",
			{ itemIds: [seeded.items.tortillas, seeded.items.paper] },
			{ source: "pointer" },
		)
		expect(removed).toMatchObject({ ok: true, summary: "Removed 1 of 2 items" })
		if (!removed.ok || !removed.runId) throw new Error("the partial removal lost its Undo")
		const items = async () =>
			activeListSchema
				.parse(await fake.client.query(api.shoppingLists.getActiveListByHousehold, {}))
				?.items.map((item) => item.name) ?? []
		expect(await items()).toContain("Kitchen paper")
		expect(await items()).not.toContain("Corn tortillas")
		await runner.run("undo_run", { runId: removed.runId }, { source: "pointer" })
		expect(await items()).toEqual(expect.arrayContaining(["Corn tortillas", "Kitchen paper"]))
	})
})

test("checks tapped quickly end in the last state", async () => {
	const { fake, seeded, run, shown } = setup()
	await fake.settle()
	const release = fake.hold()
	const taps = [true, false, true].map((checked) =>
		run("toggle_shopping_item", { itemId: seeded.items.limes, checked }),
	)
	await expect
		.poll(() => shown().find((item) => item._id === seeded.items.limes)?.checked)
		.toBe(true)
	release()
	await Promise.all(taps)
	await fake.settle()
	expect(shown().find((item) => item._id === seeded.items.limes)?.checked).toBe(true)
})

test("a check on a line the backend archived is refused in the backend's own words", async () => {
	const { fake, seeded, run } = setup()
	fake.db.patch(seeded.items.limes, { archivedAt: 1 })
	expect(
		await run("toggle_shopping_item", { itemId: seeded.items.limes, checked: true }),
	).toMatchObject({
		ok: false,
		code: "archived",
		message: "That item can't be changed any more.",
		outcome: "rejected",
	})
})

test("the grouping is kept on the list for the whole household", async () => {
	const { fake, run } = setup()
	expect(await run("set_shopping_grouping", { grouping: "recipe" })).toMatchObject({ ok: true })
	const list = activeListSchema.parse(
		await fake.client.query(api.shoppingLists.getActiveListByHousehold, {}),
	)
	expect(list?.list.layoutConfig?.groupBy).toBe("recipe")
})

test("the + tiles open the room's drawers through the URL", async () => {
	const { run, navigated } = setup()
	await run("open_add_item", {})
	await run("open_add_pantry", {})
	await run("open_from_recipe", {})
	expect(navigated).toEqual([
		"/shopping?sheet=add-item",
		"/shopping?tab=pantry&sheet=add-pantry",
		"/library",
	])
})
