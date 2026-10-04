// Cook's interface: the catalogue gets start_cook and finish_cooking, available everywhere, and
// start_cook opens Cook at the meal's address without writing anything.
import { expect, test } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { cookActions } from "./index"

test("Cook's actions are named for the catalogue and available to run", () => {
	const screen = createScreenContext()
	expect(cookActions.map((def) => def.name)).toEqual(["start_cook", "finish_cooking"])
	for (const def of cookActions) expect(def.available?.({ screen }) ?? true).toBe(true)
})

test("start_cook opens Cook for the planned dish, and a dish without its meal is refused", async () => {
	const visited: string[] = []
	const runner = createRunner({
		registry: createRegistry([...cookActions]),
		client: createFakeBackend().client,
		screen: createScreenContext(),
		navigate: (to) => visited.push(to),
	})
	const opened = await runner.run(
		"start_cook",
		{ recipeId: "recipes_1", slotId: "slot_1", dishId: "dish_2" },
		{ source: "palette" },
	)
	expect(opened).toMatchObject({ ok: true })
	expect(visited).toEqual(["/recipes/recipes_1/cook?slot=slot_1&dish=dish_2"])
	const refused = await runner.run(
		"start_cook",
		{ recipeId: "recipes_1", dishId: "dish_2" },
		{ source: "palette" },
	)
	expect(refused).toMatchObject({ ok: false, outcome: "not_sent" })
	expect(visited).toHaveLength(1)
})
