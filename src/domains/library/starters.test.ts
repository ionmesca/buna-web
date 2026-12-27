// Where there is no assistant, Buna's own recipes come in by hand: all of them after a yes, or one.
import { readFileSync } from "node:fs"
import { expect, test, vi } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { createFakeBackend, type FakeContext } from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import { libraryActions } from "./index"
import { addStarterRecipes, STARTER_COUNT } from "./starters"

vi.mock("@/backend", async (original) => ({
	...(await original<typeof import("@/backend")>()),
	withoutAssistant: () => true,
}))

function setup(yes = true) {
	let left = 2
	const saved: unknown[] = []
	const fake = createFakeBackend({
		handlers: {
			"starterRecipes:addAll": () => {
				const added = left
				left = 0
				return { added }
			},
			"starterRecipes:addOne": (_: FakeContext, args: { slug: string; changeRunId: string }) => {
				const receipt = { recovery: { class: "reversible", undoHandle: args.changeRunId } }
				const isNew = !saved.includes(args.slug)
				saved.push(args.slug)
				return { success: true, id: "recipes_1", ...(isNew ? { receipt } : {}) }
			},
		},
	})
	const runner = createRunner({
		registry: createRegistry(libraryActions),
		client: fake.client,
		screen: createScreenContext(),
		confirm: async () => yes,
	})
	return (name: string, input: unknown = {}) => runner.run(name, input, { source: "test" })
}

test("all of them come in after a yes, and a second time says they are here", async () => {
	expect(await setup(false)("add_starter_recipes")).toMatchObject({ ok: false, code: "cancelled" })
	const run = setup()
	expect(await run("add_starter_recipes")).toMatchObject({ summary: "Added 2 recipes" })
	expect(await run("add_starter_recipes")).toMatchObject({
		summary: "Buna's recipes are already here",
	})
})

test("one is saved with Undo and named for its page; one already here just opens", async () => {
	const run = setup()
	const first = await run("add_starter_recipe", { slug: "banana-bread" })
	expect(first).toMatchObject({ summary: "Saved to your library", data: { recipeId: "recipes_1" } })
	expect(first.ok && first.runId).toBe(first.operationId)
	const again = await run("add_starter_recipe", { slug: "banana-bread" })
	expect(again).toMatchObject({ summary: "Already in your library" })
	expect(again).not.toHaveProperty("runId")
})

test("the question says how many there are", () => {
	const path = new URL("../../../self-host/catalog/recipes.json", import.meta.url)
	expect(JSON.parse(readFileSync(path, "utf8"))).toHaveLength(STARTER_COUNT)
	expect(addStarterRecipes.confirmCopy().description).toContain(String(STARTER_COUNT))
})
