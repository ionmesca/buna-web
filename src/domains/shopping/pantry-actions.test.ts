// The pantry's writes and "Already in your pantry" through the runner on the fake backend.
import { describe, expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { pantryExclusionsSchema, pantryListSchema } from "@/backend/schemas/pantry"
import { activeListSchema } from "@/backend/schemas/shopping"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import { seedShopping } from "../../../fixtures/household/shopping"
import { shoppingActions } from "./index"

function setup() {
	const fake = createFakeBackend()
	const seeded = seedShopping(fake.db, seedHousehold(fake.db))
	const runner = createRunner({
		registry: createRegistry([...shoppingActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const live = <T>(
		ref: Parameters<typeof fake.client.watchQuery>[0],
		parse: (raw: unknown) => T,
	) => {
		const watch = fake.client.watchQuery(ref, {})
		watch.onUpdate(() => {})
		return () => parse(watch.localQueryResult())
	}
	const chips = live(api.mealShoppingSync.pantryExclusions, (raw) =>
		raw ? pantryExclusionsSchema.parse(raw).map((row) => row.name) : [],
	)
	const pantry = live(api.pantryItems.listItems, (raw) =>
		raw ? pantryListSchema.parse(raw).items.map((item) => [item.name, item.confidence]) : [],
	)
	const list = live(api.shoppingLists.getActiveListByHousehold, (raw) =>
		(activeListSchema.parse(raw ?? null)?.items ?? []).map((item) => item.name),
	)
	const run = (name: string, input: unknown) => runner.run(name, input, { source: "pointer" })
	const undo = async (result: Awaited<ReturnType<typeof run>>) => {
		if (!result.ok || !result.runId) throw new Error(`no run id: ${JSON.stringify(result)}`)
		return run("undo_run", { runId: result.runId })
	}
	return { fake, seeded, run, undo, chips, pantry, list }
}

describe("I'm out of a staple", () => {
	test("the chip leaves at once, the line lands on the list, and one Undo takes both back", async () => {
		const { fake, seeded, run, undo, chips, pantry, list } = setup()
		await fake.settle()
		expect(chips()).toEqual(["Ground cumin", "Olive oil", "Sea salt"])
		const release = fake.hold()
		const pending = run("pantry_out", { pantryItemId: seeded.pantry.oil, name: "Olive oil" })
		await expect.poll(() => chips()).toEqual(["Ground cumin", "Sea salt"])
		release()
		const moved = await pending
		expect(moved).toMatchObject({ ok: true, summary: "Moved Olive oil to list" })
		await fake.settle()
		expect(list()).toContain("Olive oil")
		expect(pantry().map(([name]) => name)).not.toContain("Olive oil")
		await undo(moved)
		await fake.settle()
		expect(chips()).toContain("Olive oil")
		expect(list()).not.toContain("Olive oil")
		expect(pantry().map(([name]) => name)).toContain("Olive oil")
	})

	test("a second tap on a staple already out is the outcome asked for, not an error", async () => {
		const { seeded, run } = setup()
		await run("pantry_out", { pantryItemId: seeded.pantry.oil })
		expect(await run("pantry_out", { pantryItemId: seeded.pantry.oil })).toMatchObject({ ok: true })
	})

	test("a lost answer is not retried into a success without Undo; the chip's fate shows live", async () => {
		const { fake, seeded, run, chips, list } = setup()
		fake.dropNextAnswer("mealShoppingSync:pantryOut")
		const moved = await run("pantry_out", { pantryItemId: seeded.pantry.oil, name: "Olive oil" })
		expect(moved).toMatchObject({ ok: false, outcome: "unknown" })
		await fake.settle()
		expect(chips()).not.toContain("Olive oil")
		expect(list()).toContain("Olive oil")
	})
})

describe("the pantry", () => {
	test("an added item is Usually have, and Undo takes it out again", async () => {
		const { fake, run, undo, pantry } = setup()
		const added = await run("add_pantry_items", { items: [{ name: "Tahini" }] })
		expect(added).toMatchObject({ ok: true, summary: "Added Tahini to pantry" })
		await fake.settle()
		expect(pantry()).toContainEqual(["Tahini", "usual"])
		await undo(added)
		await fake.settle()
		expect(pantry().map(([name]) => name)).not.toContain("Tahini")
	})

	test("an item moves to Staples at once, and a stale version is refused with the conflict copy", async () => {
		const { fake, seeded, run, pantry } = setup()
		await fake.settle()
		const release = fake.hold()
		const pending = run("update_pantry_item", {
			itemId: seeded.pantry.honey,
			patch: { confidence: "staple" },
		})
		await expect.poll(() => pantry()).toContainEqual(["Honey", "staple"])
		release()
		expect(await pending).toMatchObject({ ok: true, summary: "Moved to Staples" })
		expect(
			await run("update_pantry_item", {
				itemId: seeded.pantry.honey,
				patch: { confidence: "usual" },
				expectedVersion: 1,
			}),
		).toMatchObject({ ok: false, code: "version_conflict", outcome: "rejected" })
		await fake.settle()
		expect(pantry()).toContainEqual(["Honey", "staple"])
	})

	test("a removed item comes back with Undo", async () => {
		const { fake, seeded, run, undo, pantry } = setup()
		const removed = await run("remove_pantry_item", { itemId: seeded.pantry.rice })
		expect(removed).toMatchObject({ ok: true, summary: "Removed Basmati rice from pantry" })
		await fake.settle()
		expect(pantry().map(([name]) => name)).not.toContain("Basmati rice")
		await undo(removed)
		await fake.settle()
		expect(pantry().map(([name]) => name)).toContain("Basmati rice")
	})
})

describe("Already have it", () => {
	const seen = (setUp: ReturnType<typeof setup>) => async () => {
		const raw = await setUp.fake.client.query(api.shoppingLists.getActiveListByHousehold, {})
		return activeListSchema.parse(raw)?.items.find((item) => item.name === "Limes")
	}

	test("checks the line off and keeps the thing in the pantry, and one Undo takes both back", async () => {
		const world = setup()
		const { fake, run, undo, pantry } = world
		const limes = seen(world)
		await fake.settle()
		const itemId = (await limes())?._id
		const kept = await run("have_shopping_item", { itemId, name: "Limes" })
		expect(kept).toMatchObject({ ok: true, summary: "Added Limes to pantry" })
		await fake.settle()
		expect((await limes())?.checked).toBe(true)
		expect(pantry().map(([name]) => name)).toContain("Limes")
		await undo(kept)
		await fake.settle()
		expect((await limes())?.checked).toBe(false)
		expect(pantry().map(([name]) => name)).not.toContain("Limes")
	})

	test("a pantry that says no leaves the line on the list", async () => {
		const world = setup()
		const { fake, run } = world
		const limes = seen(world)
		await fake.settle()
		const itemId = (await limes())?._id
		fake.failNext("pantryItems:addBatch", new Error("Server Error"))
		expect(await run("have_shopping_item", { itemId, name: "Limes" })).toMatchObject({ ok: false })
		await fake.settle()
		expect((await limes())?.checked).toBe(false)
	})
})
