// Cook's interface: the catalogue gets start_cook and finish_cooking. start_cook belongs to an open
// Read page (C there opens Cook for that recipe and its meal) and writes nothing; finish_cooking
// runs anywhere.
import { expect, test } from "vitest"
import { createRegistry, createRunner, installShortcuts, shortcutTable } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { cookActions } from "./index"

function setup() {
	const visited: string[] = []
	const screen = createScreenContext()
	const registry = createRegistry([...cookActions])
	const runner = createRunner({
		registry,
		client: createFakeBackend().client,
		screen,
		navigate: (to) => visited.push(to),
	})
	return { visited, screen, runner, registry }
}

const openRead = (
	screen: ReturnType<typeof createScreenContext>,
	value: Record<string, string | number>,
) => screen.publish("recipe", { phase: "cook", value: { title: "Banana pancakes", ...value } })

test("Cook's actions are named for the catalogue; start_cook only while a recipe is open", () => {
	const { screen } = setup()
	expect(cookActions.map((def) => def.name)).toEqual(["start_cook", "finish_cooking"])
	const [start, finish] = cookActions
	expect(start.available?.({ screen })).toBe(false)
	expect(finish.available?.({ screen }) ?? true).toBe(true)
	openRead(screen, { recipeId: "recipes_1" })
	expect(start.available?.({ screen })).toBe(true)
})

test("C does nothing with no recipe open, and on a Read page opens Cook for its dish", async () => {
	const { visited, screen, runner, registry } = setup()
	const listeners: Array<(event: never) => void> = []
	const ran: Array<Promise<unknown>> = []
	installShortcuts(
		{ addEventListener: (_type, fn) => listeners.push(fn as never), removeEventListener: () => {} },
		{
			table: shortcutTable(registry),
			enabled: () => true,
			desktop: () => true,
			activeScopes: () => new Set(["global"]),
			run: (name) => ran.push(runner.run(name, {}, { source: "keyboard" })),
		},
	)
	const pressC = async () => {
		for (const fn of listeners)
			fn({ key: "c", defaultPrevented: false, preventDefault() {}, target: null } as never)
		await Promise.all(ran)
	}
	await pressC()
	expect(visited).toEqual([])
	openRead(screen, { recipeId: "recipes_1", slotId: "slot_1", dishId: "dish_2", servings: 6 })
	await pressC()
	expect(visited).toEqual(["/recipes/recipes_1/cook?slot=slot_1&dish=dish_2&servings=6"])
})

test("a named recipe wins over the page, and a dish without its meal is refused", async () => {
	const { visited, screen, runner } = setup()
	openRead(screen, { recipeId: "recipes_1", slotId: "slot_1" })
	await runner.run("start_cook", { recipeId: "recipes_9" }, { source: "palette" })
	expect(visited).toEqual(["/recipes/recipes_9/cook"])
	const refused = await runner.run(
		"start_cook",
		{ recipeId: "recipes_1", dishId: "dish_2" },
		{ source: "palette" },
	)
	expect(refused).toMatchObject({ ok: false, outcome: "not_sent" })
	expect(visited).toHaveLength(1)
})
