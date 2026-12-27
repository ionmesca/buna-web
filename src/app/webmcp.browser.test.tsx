// The WebMCP bridge through its interface: what the page offers a browser agent, while someone is
// signed in, and that the ids a read gives work in the action that follows. On the demo household.
import { expect, test } from "vitest"
import type { ModelContextTool } from "@/actions/to-model-context-tool"
import { createDemo } from "@/backend/fake/demo"
import { createScreenContext } from "@/context/screen-context"
import { registry } from "./catalog"
import { createAppRunner } from "./providers"
import { OFFERED_ACTIONS, offerPageTools } from "./webmcp"

/** A browser's side of WebMCP: it keeps what is registered until the page's signal aborts. */
function browser() {
	const tools = new Map<string, ModelContextTool>()
	return {
		tools,
		registerTool(tool: object, { signal }: { signal: AbortSignal }) {
			const { name } = tool as ModelContextTool
			tools.set(name, tool as ModelContextTool)
			signal.addEventListener("abort", () => tools.delete(name))
		},
		async call(name: string, input: unknown = {}) {
			const tool = tools.get(name)
			if (!tool) throw new Error(`The page offers no ${name}`)
			// biome-ignore lint/suspicious/noExplicitAny: an agent reads plain JSON
			return JSON.parse(JSON.stringify(await tool.execute(input))) as any
		},
	}
}

async function signedInPage() {
	const runtime = createDemo("full", 0).runtime
	const runner = createAppRunner(runtime, createScreenContext(), {
		confirm: async () => false,
		acks: { show: () => {} },
		navigate: () => {},
		chatMounted: () => false,
		updated: () => false,
	})
	const agent = browser()
	const stop = offerPageTools(agent, runner, runtime)
	await expect.poll(() => agent.tools.size).toBeGreaterThan(0)
	return { agent, runtime, stop }
}

test("every offered action exists and is one agents may have", () => {
	for (const name of OFFERED_ACTIONS) {
		expect(registry.get(name), name).toBeDefined()
		expect(registry.get(name)?.agent, name).not.toBe(false)
	}
})

test("an agent finds a recipe, plans it, reads it back and undoes it", async () => {
	const { agent } = await signedInPage()
	const { recipes } = await agent.call("search_recipes", { query: "dal" })
	const { from } = await agent.call("read_plan")
	const slot = { date: from, mealType: "snack", recipeId: recipes[0].recipeId }
	const added = await agent.call("replace_slot", { slot })
	expect(added).toMatchObject({ ok: true })

	const snacks = async () =>
		(await agent.call("read_plan", { days: 1 })).meals.filter(
			(meal: { mealType: string }) => meal.mealType === "snack",
		)
	expect(await snacks()).toMatchObject([{ dishes: [{ title: recipes[0].title }] }])
	await agent.call("undo_run", { runId: added.runId, reason: "Changed their mind" })
	expect(await snacks()).toEqual([])
})

test("an agent checks off an item it read, and reads a recipe in full", async () => {
	const { agent } = await signedInPage()
	const { items } = await agent.call("read_shopping_list")
	const open = items.find((item: { checked: boolean }) => !item.checked)
	await agent.call("toggle_shopping_item", { itemId: open.itemId, checked: true })
	const after = await agent.call("read_shopping_list")
	expect(after.items).toContainEqual(
		expect.objectContaining({ itemId: open.itemId, checked: true }),
	)

	const { recipes } = await agent.call("search_recipes", { query: "dal" })
	const recipe = await agent.call("get_recipe", { id: recipes[0].recipeId })
	expect(recipe.ingredients.length).toBeGreaterThan(0)
	expect(recipe.steps.length).toBeGreaterThan(0)
	expect((await agent.call("read_pantry")).items.length).toBeGreaterThan(0)

	const { collections } = await agent.call("list_collections")
	const filed = { collectionId: collections[0].collectionId, recipeIds: [recipe.recipeId] }
	expect(await agent.call("file_recipes", filed)).toMatchObject({ ok: true })
})

test("a wrong input comes back as words, never a throw", async () => {
	const { agent } = await signedInPage()
	expect(await agent.call("search_recipes", {})).toMatchObject({ ok: false })
	expect(await agent.call("read_plan", { days: 400 })).toMatchObject({ ok: false })
})

test("signing out takes every tool back", async () => {
	const { agent, runtime, stop } = await signedInPage()
	await runtime.auth.signOut()
	expect(agent.tools.size).toBe(0)
	stop()
})
