import { describe, expect, test } from "vitest"
import { seedHousehold } from "../../../fixtures/household"
import { seedDemoHousehold } from "../../../fixtures/household/demo"
import { COOKBOOK } from "../../../fixtures/household/demo/cookbook"
import { seedOne, seedWorst } from "../../../fixtures/household/demo/worst"
import { createFakeBackend, FAKE_NOW } from "./index"

function demo() {
	const { db } = createFakeBackend({ now: () => FAKE_NOW })
	seedDemoHousehold(db, seedHousehold(db), FAKE_NOW)
	return db
}

interface Need {
	amount?: number
	origin: { kind: string; recipeId?: string }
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

	test("planned meals point at recipes in the Library", () => {
		const db = demo()
		const ids = new Set(db.all("recipes").map((row) => row._id))
		const planned = db.all("mealSlots").flatMap((row) => row.recipeId ?? [])
		expect(planned.filter((id) => !ids.has(String(id)))).toEqual([])
	})

	test("the list buys what its recipes use, in their amounts", () => {
		const db = demo()
		for (const item of db.all("shoppingItems"))
			for (const { amount, origin } of (item.sources ?? []) as Need[]) {
				if (origin.kind !== "recipe") continue
				const recipe = db.all("recipes").find((row) => row._id === origin.recipeId)
				expect(recipe?.ingredients).toContainEqual(
					expect.objectContaining({ displayName: item.name, amount }),
				)
			}
	})

	test("the Plan sits on the local day and no dinner lands on another, over a clock change", () => {
		// Ten past midnight, local time, the day before many zones put their clocks back.
		const at = new Date(2026, 9, 24, 0, 10).getTime()
		const { db } = createFakeBackend({ now: () => at })
		seedDemoHousehold(db, seedHousehold(db), at)
		const days = db.all("mealSlots").map((row) => `${row.date} ${row.mealType}`)
		expect(days).toContain("2026-10-24 breakfast")
		expect(new Set(days).size).toBe(days.length)
	})
})

test("the least kind household: names and dishes as long as real ones, and a history as long as it gets", () => {
	const { db } = createFakeBackend({ now: () => FAKE_NOW })
	const household = seedHousehold(db)
	seedDemoHousehold(db, household, FAKE_NOW)
	seedWorst(db, household, FAKE_NOW)
	const longest = (table: string, field: string) =>
		Math.max(...db.all(table).map((row) => String(row[field] ?? "").length))
	expect(longest("recipes", "title")).toBeGreaterThan(50)
	expect(db.all("agentSessions").length).toBeGreaterThan(20)
})

test("one of everything: one recipe, one talk", () => {
	const { db } = createFakeBackend({ now: () => FAKE_NOW })
	seedOne(db, seedHousehold(db), FAKE_NOW)
	expect(db.all("recipes")).toHaveLength(1)
	expect(db.all("agentSessions")).toHaveLength(1)
})
