// Planned meals and the shopping list, as a household meets them: plan a meal and its groceries are
// there, take it off and they go, and what a person did to the list stays done.
import { beforeEach, describe, expect, it } from "vitest"
import { createFakeDb } from "../../../src/backend/fake/db"
import { fakeHandlers } from "../../../src/backend/fake/handlers"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { extraHandlers } from "./extra"
import { syncMealGroceries } from "./mealGroceries"

const NOW = Date.parse("2026-12-27T12:00:00Z")
const RULES = { ...fakeHandlers, ...extraHandlers }

let ctx: FakeContext

beforeEach(() => {
	const db = createFakeDb(() => NOW)
	const userId = db.insert("users", { name: "Ana" })
	const householdId = db.insert("households", { name: "Ana's household" })
	db.insert("householdMembers", { householdId, userId, role: "owner", isDefault: true })
	db.insert("fakeSession", { userId })
	ctx = { db, now: () => NOW }
})

/** A call as lib/host.ts makes it: the rule, then the groceries of whatever it changed. */
function call(name: string, args: unknown): Record<string, unknown> {
	const before = ctx.db.all("mealSlots")
	const answer = (RULES[name] as (ctx: FakeContext, args: unknown) => unknown)(ctx, args)
	syncMealGroceries(ctx, before)
	return (answer ?? {}) as Record<string, unknown>
}

const recipe = (title: string, ingredients: string[]) =>
	String(call("recipes:create", { title, ingredients, steps: ["Cook."] }).id)

const plan = (date: string, recipeId: string, more: object = {}, run?: string) =>
	String(
		call("mealSlots:replaceSlot", {
			slot: { date, mealType: "dinner", status: "accepted", dishes: [{ recipeId }], ...more },
			changeRunId: run,
		}).slotId,
	)

interface Line {
	_id: string
	name: string
	amount?: number
	unit?: string
	checked: boolean
	recipeSources?: Array<{ recipeTitle: string }>
}
const lines = () =>
	((call("shoppingLists:getActiveListByHousehold", {}).items ?? []) as Line[]).sort((a, b) =>
		a.name.localeCompare(b.name),
	)
const list = () => lines().map((l) => [l.name, l.amount, l.unit].filter(Boolean).join(" "))
const line = (name: string) => lines().find((l) => l.name === name) as Line

const DAL = [
	"200 g red lentils",
	"2 onions",
	"1 tbsp oil",
	"500 ml water",
	"200 ml pasta cooking water",
	"Salt, to taste",
]

describe("a planned meal", () => {
	it("puts its groceries on the list once, without tap water and seasoning", () => {
		plan("2026-12-29", recipe("Dal", DAL))
		expect(list()).toEqual(["oil 1 tbsp", "onions 2", "red lentils 200 g"])
		expect(line("onions").recipeSources).toMatchObject([{ recipeTitle: "Dal" }])
		syncMealGroceries(ctx, ctx.db.all("mealSlots"))
		expect(list()).toHaveLength(3)
	})

	it("lists fresh food that has no amount", () => {
		plan("2026-12-29", recipe("Salad", ["Basil leaves", "Black pepper"]))
		expect(list()).toEqual(["basil leaves"])
	})

	it("waits for a yes when it is only suggested", () => {
		const slotId = plan("2026-12-29", recipe("Dal", DAL), { status: "proposed" })
		expect(list()).toEqual([])
		call("mealSlots:setSlotStatus", { slotId, action: "accept" })
		expect(list()).toHaveLength(3)
	})

	it("adds nothing for a day that is over", () => {
		plan("2026-12-20", recipe("Dal", DAL))
		expect(list()).toEqual([])
	})

	it("adds up with another meal's, in units that add up", () => {
		plan("2026-12-29", recipe("Dal", DAL))
		plan("2026-12-30", recipe("Soup", ["1 kg red lentils", "1 onion", "100 g onions"]))
		expect(list()).toEqual(["oil 1 tbsp", "onions 3", "onions 100 g", "red lentils 1200 g"])
	})
})

describe("a meal that comes off the plan", () => {
	it("takes its own amounts back and leaves the other meal's", () => {
		const slotId = plan("2026-12-29", recipe("Dal", DAL))
		plan("2026-12-30", recipe("Soup", ["1 kg red lentils"]))
		call("mealSlots:deleteSlot", { slotId })
		expect(list()).toEqual(["red lentils 1 kg"])
	})

	it("leaves what is in the basket, and what someone typed", () => {
		call("shoppingLists:createOrGetActiveList", {})
		const listId = ctx.db.all("shoppingLists")[0]._id
		call("shoppingItems:addItem", { listId, name: "Onions" })
		const slotId = plan("2026-12-29", recipe("Dal", DAL))
		call("shoppingItems:toggleItem", { itemId: line("oil")._id, checked: true })
		call("mealSlots:setSlotStatus", { slotId, action: "skip" })
		expect(list()).toEqual(["oil 1 tbsp", "Onions"])
	})

	it("brings its groceries back when the removal is undone, but not one the person deleted", () => {
		const slotId = plan("2026-12-29", recipe("Dal", DAL))
		const listId = ctx.db.all("shoppingLists")[0]._id
		call("shoppingItems:deleteItem", { listId, itemId: line("oil")._id })
		call("mealSlots:deleteSlot", { slotId, changeRunId: "off" })
		expect(list()).toEqual([])
		call("changeLog:undoRunPublic", { runId: "off" })
		expect(list()).toEqual(["onions 2", "red lentils 200 g"])
	})

	it("is undone from rows stored as JSON, which keeps no undefined values", () => {
		const slotId = plan("2026-12-29", recipe("Dal", DAL))
		call("mealSlots:deleteSlot", { slotId, changeRunId: "off" })
		for (const row of ctx.db.all("changeRows")) {
			ctx.db.delete(row._id)
			ctx.db.insert("changeRows", JSON.parse(JSON.stringify(row)))
		}
		call("changeLog:undoRunPublic", { runId: "off" })
		expect(ctx.db.get(slotId)?.deletedAt).toBeUndefined()
		expect(list()).toHaveLength(3)
	})

	it("goes with Undo of the meal itself", () => {
		plan("2026-12-29", recipe("Dal", DAL), {}, "add")
		call("changeLog:undoRunPublic", { runId: "add" })
		expect(list()).toEqual([])
	})
})

it("a move keeps the list as the person left it", () => {
	const slotId = plan("2026-12-29", recipe("Dal", DAL))
	const listId = ctx.db.all("shoppingLists")[0]._id
	call("shoppingItems:deleteItem", { listId, itemId: line("oil")._id })
	const move = { fromDate: "2026-12-29", fromMealType: "dinner", toMealType: "dinner" }
	call("mealSlots:moveCalendarSlots", { moves: [{ ...move, toDate: "2026-12-31" }] })
	expect(ctx.db.get(slotId)?.date).toBe("2026-12-31")
	expect(list()).toEqual(["onions 2", "red lentils 200 g"])
})

it("a swap changes one recipe's groceries for the other's; cooking changes nothing", () => {
	const slotId = plan("2026-12-29", recipe("Dal", DAL))
	const soup = recipe("Soup", ["3 leeks"])
	const dishes = [{ recipeId: soup }]
	call("mealSlots:replaceSlot", { slotId, slot: { status: "accepted", dishes } })
	expect(list()).toEqual(["leeks 3"])
	call("mealSlots:setSlotStatus", { slotId, action: "cook" })
	expect(list()).toEqual(["leeks 3"])
})

describe("a Buna that had a plan before it filled the list", () => {
	it("adds nothing for the meals already planned, and fills from the next one", () => {
		const dal = recipe("Dal", DAL)
		const soup = recipe("Soup", ["1 leek"])
		const early = plan("2026-12-29", dal)
		for (const { _id } of ctx.db.all("mealGroceries")) ctx.db.delete(_id)
		for (const { _id } of ctx.db.all("shoppingItems")) ctx.db.delete(_id)

		call("mealSlots:setSlotStatus", { slotId: early, action: "cook" })
		expect(list()).toEqual([])
		plan("2026-12-30", soup)
		expect(list()).toEqual(["leek 1"])
	})
})

describe("the pantry", () => {
	it("keeps what is at home off the list, and says so while the meal is ahead", () => {
		call("pantryItems:addBatch", { items: [{ name: "Onion" }, { name: "Rice" }] })
		const slotId = plan("2026-12-29", recipe("Dal", DAL))
		expect(list()).toEqual(["oil 1 tbsp", "red lentils 200 g"])
		const left = () =>
			(call("mealShoppingSync:pantryExclusions", {}).items as Line[]).map((i) => i.name)
		expect(left()).toEqual(["Onion"])
		call("mealSlots:deleteSlot", { slotId })
		expect(left()).toEqual([])
	})
})

describe("Add missing", () => {
	const add = (recipeId: string, name: string, amount: number, changeRunId: string) =>
		call("shoppingItems:addItem", {
			listId: call("shoppingLists:createOrGetActiveList", {}).listId,
			name,
			amount,
			unit: "g",
			changeRunId,
			recipeSources: [{ recipeId, recipeTitle: "Dal" }],
		})

	it("keeps the amount, restates it on a second tap, and undoes to what was there", () => {
		const id = recipe("Dal", DAL)
		add(id, "red lentils", 200, "one")
		add(id, "red lentils", 400, "two")
		expect(list()).toEqual(["red lentils 400 g"])
		call("changeLog:undoRunPublic", { runId: "two" })
		expect(list()).toEqual(["red lentils 200 g"])
		call("changeLog:undoRunPublic", { runId: "one" })
		expect(list()).toEqual([])
	})

	it("adds a food the recipe names twice in one tap", () => {
		const id = recipe("Dal", DAL)
		add(id, "red lentils", 200, "one")
		add(id, "red lentils", 50, "one")
		expect(list()).toEqual(["red lentils 250 g"])
	})

	it("is not doubled when the recipe is planned after", () => {
		const id = recipe("Dal", ["200 g red lentils"])
		add(id, "red lentils", 200, "one")
		const slotId = plan("2026-12-29", id)
		expect(list()).toEqual(["red lentils 200 g"])
		call("mealSlots:deleteSlot", { slotId })
		expect(list()).toEqual(["red lentils 200 g"])
	})

	it("shops for one meal of the recipe, not for every one", () => {
		const id = recipe("Dal", ["200 g red lentils"])
		add(id, "red lentils", 200, "one")
		plan("2026-12-29", id)
		const second = plan("2026-12-31", id)
		expect(list()).toEqual(["red lentils 400 g"])
		call("mealSlots:deleteSlot", { slotId: second })
		expect(list()).toEqual(["red lentils 200 g"])
	})
})
