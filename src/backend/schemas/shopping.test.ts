import { expect, test } from "vitest"
import { pantryExclusionsSchema, pantryListSchema } from "./pantry"
import { sharedListSchema } from "./shared-list"
import { activeListSchema } from "./shopping"

test("an active list parses loosely and every item carries the backend's version", () => {
	const parsed = activeListSchema.parse({
		list: { _id: "shoppingLists_1", householdId: "h1", status: "active" },
		items: [
			{ _id: "i1", _creationTime: 10, name: "Limes", checked: true, ingredientVisual: {} },
			{ _id: "i2", _creationTime: 11, name: "Rice", updatedAt: 20 },
		],
	})
	expect(parsed?.items.map((item) => [item._id, item.checked, item.version])).toEqual([
		["i1", true, 10],
		["i2", false, 20],
	])
	expect(activeListSchema.parse(null)).toBeNull()
	expect(() => activeListSchema.parse({ list: {}, items: [] })).toThrow()
})

test("a malformed ledger breakdown costs the breakdown, never the list", () => {
	const parsed = activeListSchema.parse({
		list: { _id: "l1", layoutConfig: { groupBy: "recipe" } },
		items: [
			{ _id: "i1", _creationTime: 1, name: "garlic", sources: { not: "an array" } },
			{
				_id: "i2",
				_creationTime: 2,
				name: "basil",
				sources: [
					{
						itemId: "x",
						amount: 1,
						origin: { kind: "recipe", recipeId: "r", recipeTitle: "Pesto" },
					},
				],
			},
		],
	})
	expect(parsed?.items[0]?.sources).toBeUndefined()
	expect(parsed?.items[1]?.sources?.[0]?.origin?.recipeTitle).toBe("Pesto")
	expect(parsed?.list.layoutConfig?.groupBy).toBe("recipe")
})

test("pantry confidence reads staple or usual, whatever else arrives", () => {
	const { items } = pantryListSchema.parse({
		items: [
			{ _id: "p1", _creationTime: 1, name: "salt", confidence: "staple" },
			{ _id: "p2", _creationTime: 2, name: "honey" },
			{ _id: "p3", _creationTime: 3, name: "oats", confidence: "sometimes" },
		],
	})
	expect(items.map((item) => item.confidence)).toEqual(["staple", "usual", "usual"])
})

test("an exclusion row with no pantry id is dropped, the rest stand", () => {
	expect(
		pantryExclusionsSchema.parse({
			items: [
				{ id: "a", name: "Olive oil", pantryItemId: "p1" },
				{ id: "b", name: "Salt" },
				"junk",
			],
		}),
	).toEqual([{ id: "a", name: "Olive oil", pantryItemId: "p1" }])
	expect(pantryExclusionsSchema.parse({})).toEqual([])
})

test("a shared list keeps its household name and tolerates an unknown unit system", () => {
	const shared = sharedListSchema.parse({
		household: { householdId: "h", name: "Ana's Kitchen", measurementSystem: "imperial" },
		list: { _id: "l1" },
		items: [],
	})
	expect(shared?.household).toEqual({
		householdId: "h",
		name: "Ana's Kitchen",
		measurementSystem: undefined,
	})
	expect(sharedListSchema.parse(null)).toBeNull()
})
