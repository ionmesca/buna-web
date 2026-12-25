// The Read page's reads and writes against the local backend: a fictional recipe made for the run
// reads back through recipeSchema by id and by slug; Mark as cooked retried under one operation id
// writes one cook log and counts once; Add missing lands on the active list under one run, and Undo
// takes it back. Archives the recipe and removes its cook log afterwards.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api, type Id } from "@/backend"
import { recipeSchema } from "@/backend/schemas/recipe"
import { cookLogsSchema } from "@/backend/schemas/recipe-household"
import { activeListSchema } from "@/backend/schemas/shopping"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`recipe contract skipped: ${skip}`)

const suffix = Date.now().toString(36)

describe.skipIf(skip !== null)("recipe Read on the local backend", () => {
	let app: ContractApp
	let recipeId: Id<"recipes">
	let slug: string
	beforeAll(async () => {
		app = await contractApp()
		const created = await app.client.mutation(api.recipes.create, {
			title: `Contract chickpea stew ${suffix}`,
			servings: 4,
			times: { total: 35 },
			ingredients: [
				{ raw: "1 cup vegetable stock", name: `contract-stock-${suffix}`, amount: 1, unit: "cup" },
				{ raw: "200 g spinach", name: `contract-spinach-${suffix}`, amount: 200, unit: "g" },
				{ raw: "Salt", name: "salt" },
			],
			steps: [{ text: "Simmer the stock.", timerMinutes: 10, ingredientIndices: [0] }],
		})
		recipeId = created.id
		slug = created.slug
	})
	afterAll(async () => {
		if (recipeId) await app.client.mutation(api.recipes.remove, { id: recipeId })
		await app?.close()
	})

	const read = async () =>
		recipeSchema.parse(
			await app.client.query(api.recipes.getById, { id: recipeId, includeDeleted: true }),
		)

	test("a recipe reads by id and by slug into the Read page's shape", async () => {
		const byId = await read()
		expect(byId).toMatchObject({
			id: recipeId,
			title: `Contract chickpea stew ${suffix}`,
			servings: 4,
			hasSourceServings: true,
			times: { total: 35 },
		})
		expect(byId?.ingredients.map((i) => [i.amount, i.unit])).toEqual([
			[1, "cup"],
			[200, "g"],
			[undefined, undefined],
		])
		expect(byId?.steps[0]?.timers).toHaveLength(1)
		const bySlug = recipeSchema.parse(await app.client.query(api.recipes.getBySlug, { slug }))
		expect(bySlug?.id).toBe(recipeId)
	})

	test("Mark as cooked retried under one operation id counts one cook", async () => {
		const before = (await read())?.timesMade ?? 0
		const options = { source: "test" as const, operationId: `contract-made-${suffix}` }
		expect(await app.runner.run("add_cook_log", { recipeId }, options)).toMatchObject({ ok: true })
		expect(await app.runner.run("add_cook_log", { recipeId }, options)).toMatchObject({ ok: true })
		expect((await read())?.timesMade).toBe(before + 1)
		const logs = cookLogsSchema.parse(
			await app.client.query(api.cookLogs.listCookLogs, { recipeId }),
		)
		const manual = logs.filter((log) => log.eventType === "manual")
		expect(manual).toHaveLength(1)
		for (const log of manual)
			await app.client.mutation(api.cookLogs.removeManualLog, { eventId: log.id as Id<"cookLogs"> })
	})

	test("Add missing puts the recipe's lines on the active list under one run, and Undo removes them", async () => {
		const names = () =>
			app.client
				.query(api.shoppingLists.getActiveListByHousehold, {})
				.then((raw) =>
					(activeListSchema.parse(raw)?.items ?? [])
						.map((item) => item.name)
						.filter((name) => name.includes(suffix)),
				)
		const added = await app.runner.run("add_missing_to_list", { recipeId }, { source: "test" })
		expect(added).toMatchObject({ ok: true, summary: "Added 2 to shopping list" })
		expect((await names()).sort()).toEqual([
			`contract-spinach-${suffix}`,
			`contract-stock-${suffix}`,
		])
		if (!added.ok || !added.runId) throw new Error("Add missing returned no run id")
		expect(
			await app.runner.run("undo_run", { runId: added.runId }, { source: "test" }),
		).toMatchObject({
			ok: true,
		})
		expect(await names()).toEqual([])
	})
})
