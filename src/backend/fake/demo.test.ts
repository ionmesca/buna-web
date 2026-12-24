import { describe, expect, test } from "vitest"
import { seedHousehold } from "../../../fixtures/household"
import { seedDemoHousehold } from "../../../fixtures/household/demo"
import { COOKBOOK } from "../../../fixtures/household/demo/cookbook"
import { createFakeBackend, FAKE_NOW } from "./index"

function demo() {
	const { db } = createFakeBackend({ now: () => FAKE_NOW })
	seedDemoHousehold(db, seedHousehold(db), FAKE_NOW)
	return db
}

describe("the demo household", () => {
	test("every recipe has its page, except the two that are bare on purpose", () => {
		const bare = demo()
			.all("recipes")
			.filter((row) => !(row.ingredients as [])?.length || !(row.steps as [])?.length)
			.map((row) => row.title)
		expect(bare).toEqual(["Pizza night", expect.stringMatching(/^Slow-cooked Sicilian aubergine/)])
	})

	test("no recipe is there twice, and the cookbook names no recipe another seed spells differently", () => {
		const titles = demo()
			.all("recipes")
			.map((row) => String(row.title))
		expect(new Set(titles).size).toBe(titles.length)
		expect([...titles].sort()).toEqual(Object.keys(COOKBOOK).sort())
	})

	test("times made, last made and ratings say what the cook log says", () => {
		const db = demo()
		for (const recipe of db.all("recipes")) {
			const cooks = db.all("cookLogs").filter((row) => row.recipeId === recipe._id)
			expect([recipe.title, recipe.timesMade]).toEqual([recipe.title, cooks.length])
			if (cooks.length === 0) continue
			expect(recipe.lastMadeAt).toBe(Math.max(...cooks.map((row) => Number(row.occurredAt))))
			const ups = cooks.filter((row) => row.sentiment === "up").length
			expect(recipe.feedbackSummary).toMatchObject({ upCount: ups })
		}
	})

	test("shopping lines and planned meals point at recipes in the Library", () => {
		const db = demo()
		const ids = new Set(db.all("recipes").map((row) => row._id))
		type Source = { origin: { kind: string; recipeId?: string } }
		const wanted = [
			...db.all("shoppingItems").flatMap((row) => (row.sources ?? []) as Source[]),
		].flatMap(({ origin }) => (origin.kind === "recipe" ? [origin.recipeId] : []))
		const planned = db.all("mealSlots").flatMap((row) => row.recipeId ?? [])
		expect([...wanted, ...planned].filter((id) => !ids.has(String(id)))).toEqual([])
	})
})
