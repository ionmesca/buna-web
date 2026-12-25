// The Read page's writes, end to end on the fake backend through the runner.
import { expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api, type Id } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { fakeHandlers } from "@/backend/fake/handlers"
import { withRecipeNeighbours } from "@/backend/fake/handlers/recipe-neighbours"
import { createScreenContext } from "@/context"
import { seedHousehold } from "../../../fixtures/household"
import { seedRecipes } from "../../../fixtures/household/recipe"
import { recipeActions, recipePath } from "./index"

const NOW = new Date(2026, 9, 4, 18, 0).getTime()

function setup({ failAddAt, failUndo }: { failAddAt?: number; failUndo?: boolean } = {}) {
	// Cook logs, the pantry and the list belong to S7 and S4: their fakes when registered, else
	// stand-ins of the same shape. The list keeps names only, so amounts are read off the writes.
	const handlers = withRecipeNeighbours(fakeHandlers)
	const addItem = handlers["shoppingItems:addItem"]
	if (!addItem) throw new Error("no shoppingItems:addItem fake")
	const sent: Array<Record<string, unknown>> = []
	handlers["shoppingItems:addItem"] = (ctx, args) => {
		sent.push(args as Record<string, unknown>)
		if (sent.length === failAddAt) throw new Error("The list is unreachable.")
		return addItem(ctx, args)
	}
	if (failUndo)
		handlers["changeLog:undoRunPublic"] = () => {
			throw new Error("The change log is unreachable.")
		}
	const fake = createFakeBackend({ now: () => NOW, handlers })
	const recipes = seedRecipes(fake.db, seedHousehold(fake.db), NOW)
	const screen = createScreenContext()
	const visited: string[] = []
	const runner = createRunner({
		registry: createRegistry([...recipeActions, undoRun]),
		client: fake.client,
		screen,
		navigate: (to) => visited.push(to),
	})
	const listed = () =>
		fake.db
			.all("shoppingItems")
			.filter((row) => row.archivedAt === undefined)
			.map((row) => row.name)
	const asked = () => sent.map((args) => [args.displayName, args.amount, args.unit ?? null])
	return { fake, recipes, screen, runner, visited, listed, asked, sent }
}

test("Mark as cooked writes one cook log and counts it on the recipe, even when retried", async () => {
	const { fake, recipes, runner } = setup()
	const watch = fake.client.watchQuery(api.recipes.getById, {
		id: recipes.stew as Id<"recipes">,
		includeDeleted: true,
	})
	watch.onUpdate(() => {})
	await fake.settle()
	const release = fake.hold()
	const pending = runner.run(
		"add_cook_log",
		{ recipeId: recipes.stew },
		{ source: "pointer", operationId: "op-1" },
	)
	await expect.poll(() => (watch.localQueryResult() as { timesMade: number }).timesMade).toBe(4)
	release()
	expect(await pending).toMatchObject({ ok: true, summary: "Marked as cooked" })
	const again = await runner.run(
		"add_cook_log",
		{ recipeId: recipes.stew },
		{ source: "pointer", operationId: "op-1" },
	)
	expect(again).toMatchObject({ ok: true })
	expect(fake.db.all("cookLogs").filter((row) => row.recipeId === recipes.stew)).toHaveLength(4)
	expect(fake.db.get(recipes.stew)?.timesMade).toBe(4)
})

test("Add missing puts what the pantry lacks on the list, scaled to the servings, and Undo takes it back", async () => {
	const { fake, recipes, runner, listed, asked, sent } = setup()
	const added = await runner.run(
		"add_missing_to_list",
		{ recipeId: recipes.stew, servings: 2 },
		{ source: "pointer" },
	)
	expect(added).toMatchObject({ ok: true, summary: "Added 5 to shopping list" })
	expect(asked()).toEqual([
		["Onion", 0.5, null],
		["Chickpeas", 1, "cans"],
		["Vegetable stock", 0.5, "cup"],
		["Spinach", 100, "g"],
		["Lemon", 0.5, null],
	])
	expect(new Set(sent.map((args) => args.changeRunId)).size).toBe(1)
	expect(listed()).toHaveLength(5)
	if (!added.ok || !added.runId) throw new Error("no run id to undo")
	expect(await runner.run("undo_run", { runId: added.runId }, { source: "pointer" })).toMatchObject(
		{
			ok: true,
		},
	)
	await fake.settle()
	expect(listed()).toEqual([])
})

test("Add missing retried under the same intent restates the list instead of doubling it", async () => {
	const { recipes, runner, listed, sent } = setup()
	const first = { source: "pointer" as const, operationId: "op-cart" }
	await runner.run("add_missing_to_list", { recipeId: recipes.stew }, first)
	await runner.run("add_missing_to_list", { recipeId: recipes.stew }, first)
	expect(listed()).toHaveLength(5)
	expect(new Set(sent.map((args) => args.changeRunId))).toEqual(new Set(["op-cart"]))
})

test("Add missing is all or nothing: a line that fails takes the landed lines back", async () => {
	const { fake, recipes, runner, listed } = setup({ failAddAt: 3 })
	const result = await runner.run(
		"add_missing_to_list",
		{ recipeId: recipes.stew },
		{ source: "pointer" },
	)
	expect(result.ok).toBe(false)
	await fake.settle()
	expect(listed()).toEqual([])
})

test("when the landed lines can't be taken back either, Add missing says how many landed, with Undo", async () => {
	const { recipes, runner, listed } = setup({ failAddAt: 3, failUndo: true })
	const result = await runner.run(
		"add_missing_to_list",
		{ recipeId: recipes.stew },
		{ source: "pointer" },
	)
	expect(result).toMatchObject({
		ok: true,
		summary: "Added 2 of 5 to shopping list",
		data: { partial: true },
	})
	expect(result.ok && result.runId).toBeTruthy()
	expect(listed()).toHaveLength(2)
})

test("a + tile acts on the recipe on screen at its stepper's servings, and stands down for a planned meal", async () => {
	const { recipes, screen, runner, listed, asked } = setup()
	const stop = screen.publish("recipe", {
		phase: "cook",
		value: { recipeId: recipes.stew, title: "Lemony chickpea stew", missing: 5, servings: 8 },
	})
	expect(await runner.run("add_missing_to_list", {}, { source: "plus" })).toMatchObject({
		ok: true,
	})
	expect(listed()).toHaveLength(5)
	expect(asked()[3]).toEqual(["Spinach", 400, "g"])
	stop()
	screen.publish("recipe", {
		phase: "cook",
		value: { recipeId: recipes.stew, title: "Lemony chickpea stew", slotId: "s1", missing: 5 },
	})
	expect(await runner.run("add_missing_to_list", {}, { source: "plus" })).toMatchObject({
		ok: false,
	})
})

test("opening a recipe goes to its Read page, with the meal it came from", async () => {
	const { runner, visited } = setup()
	await runner.run(
		"open_recipe",
		{ recipeId: "recipes_7", slotId: "s1", dishId: "d1" },
		{ source: "pointer" },
	)
	expect(visited).toEqual(["/recipes/recipes_7?slot=s1&dish=d1"])
	// The one address Read has, which Cook and Done also return to with the servings Read showed.
	expect(recipePath("r1", { slotId: "s1", dishId: "d2" }, 6)).toBe(
		"/recipes/r1?slot=s1&dish=d2&servings=6",
	)
	expect(recipePath("r 1", { dishId: "d2" })).toBe("/recipes/r%201")
})

test("Add to plan opens Plan's add-meal sheet (open_add_meal) with the recipe's id chosen", async () => {
	const { recipes, screen, runner, visited } = setup()
	expect(
		await runner.run("plan_recipe", { recipeId: "recipes_7" }, { source: "pointer" }),
	).toMatchObject({ ok: true })
	// The + tile reads the recipe on screen: its id, never the slug a link may carry.
	const stop = screen.publish("recipe", {
		phase: "cook",
		value: { recipeId: recipes.stew, title: "Lemony chickpea stew", missing: 5, servings: 4 },
	})
	expect(await runner.run("plan_recipe", {}, { source: "plus" })).toMatchObject({ ok: true })
	expect(visited).toEqual([
		"/plan?sheet=add-meal&recipe=recipes_7",
		`/plan?sheet=add-meal&recipe=${recipes.stew}`,
	])
	// A recipe that is already a plan meal is the plan's to move: no Add to plan.
	stop()
	screen.publish("recipe", {
		phase: "cook",
		value: { recipeId: recipes.stew, title: "Lemony chickpea stew", slotId: "s1", missing: 0 },
	})
	expect(await runner.run("plan_recipe", {}, { source: "plus" })).toMatchObject({
		ok: false,
		code: "unavailable",
	})
	expect(visited).toHaveLength(2)
})
