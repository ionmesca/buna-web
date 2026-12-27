// The WebMCP bridge through its interface: what the page offers a browser agent, while someone is
// signed in, and that the ids a read gives work in the action that follows. On the demo household.
import { expect, test } from "vitest"
import type { ModelContextTool } from "@/actions/to-model-context-tool"
import { createDemo } from "@/backend/fake/demo"
import { createScreenContext } from "@/context/screen-context"
import { HOUSEHOLD } from "../../fixtures/household"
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
	const screen = createScreenContext()
	const runner = createAppRunner(runtime, screen, {
		confirm: async () => false,
		acks: { show: () => {} },
		navigate: () => {},
		chatMounted: () => false,
		updated: () => false,
	})
	const agent = browser()
	const stop = offerPageTools(agent, runner, runtime)
	await expect.poll(() => agent.tools.size).toBeGreaterThan(0)
	return { agent, runtime, runner, screen, stop }
}

test("every offered action exists, is one agents may have, runs from any page and moves nobody", () => {
	const screen = createScreenContext()
	for (const name of OFFERED_ACTIONS) {
		const def = registry.get(name)
		expect(def, name).toBeDefined()
		expect(def?.agent, name).not.toBe(false)
		expect(def?.effect, name).toBe("write")
		expect(def?.available?.({ screen }) ?? true, name).toBe(true)
	}
})

test("an agent finds a recipe, plans it, reads it back and undoes it", async () => {
	const { agent } = await signedInPage()
	const { recipes } = await agent.call("search_recipes", { query: "dal" })
	const { today } = await agent.call("read_plan")
	const slot = { date: today, mealType: "snack", recipeId: recipes[0].recipeId }
	const added = await agent.call("replace_slot", { slot })
	expect(added).toMatchObject({ ok: true })

	const snacks = async () =>
		(await agent.call("read_plan", { days: 1 })).meals.filter(
			(meal: { mealType: string }) => meal.mealType === "snack",
		)
	expect(await snacks()).toMatchObject([{ title: recipes[0].title, status: "planned" }])
	await agent.call("undo_run", { runId: added.runId, reason: "Changed their mind" })
	expect(await snacks()).toEqual([])
})

test("an agent swaps a suggested meal for the option it read", async () => {
	const { agent } = await signedInPage()
	const suggested = async () =>
		(await agent.call("read_plan")).meals.find((meal: { slotId: string }) => meal.slotId === slotId)
	const { slotId, version, alternatives } = (await agent.call("read_plan")).meals.find(
		(meal: { alternatives?: unknown }) => meal.alternatives,
	)
	const [{ alternativeIndex, title }] = alternatives
	const swap = { slotId, alternativeIndex, expectedVersion: version }
	expect(await agent.call("swap_slot_alternative", swap)).toMatchObject({ ok: true })
	expect((await suggested()).title).toBe(title)
})

test("an agent reads the days before today when it asks", async () => {
	const { agent } = await signedInPage()
	const { today, meals } = await agent.call("read_plan", { pastDays: 14 })
	expect(meals.some((meal: { date: string }) => meal.date < today)).toBe(true)
	expect((await agent.call("read_plan")).meals[0].date >= today).toBe(true)
})

test("a recipe named by the agent goes on the list whatever recipe is on screen", async () => {
	const { agent, screen } = await signedInPage()
	const { recipes } = await agent.call("search_recipes", { query: "dal" })
	screen.publish("recipe", {
		phase: "cook",
		value: { recipeId: "another", title: "Another", slotId: "planned", missing: 0 },
	})
	const { recipeId } = recipes[0]
	expect(await agent.call("add_missing_to_list", { recipeId })).toMatchObject({ ok: true })
	expect(await agent.call("add_missing_to_list")).toMatchObject({ code: "unavailable" })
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

test("signing out takes every tool back, and signing in offers them once more", async () => {
	const { agent, runtime, stop } = await signedInPage()
	const offered = agent.tools.size
	await runtime.auth.signOut()
	expect(agent.tools.size).toBe(0)
	await runtime.auth.signInEmail({ email: HOUSEHOLD.members[0].email, password: "demo-password" })
	await expect.poll(() => agent.tools.size).toBe(offered)
	stop()
	expect(agent.tools.size).toBe(0)
})

test("a call the agent gives up on ends, and one refused tool costs no other", async () => {
	const { runtime, runner } = await signedInPage()
	const picky = browser()
	const stop = offerPageTools(
		{
			registerTool(tool, options) {
				if ((tool as ModelContextTool).name === "read_pantry") throw new Error("refused")
				picky.registerTool(tool, options)
			},
		},
		runner,
		runtime,
	)
	await expect.poll(() => picky.tools.has("read_plan")).toBe(true)
	expect(picky.tools.has("read_pantry")).toBe(false)
	const read = picky.tools.get("read_plan")?.execute({}, { signal: AbortSignal.abort() })
	expect(await read).toMatchObject({ ok: false })
	stop()
})
