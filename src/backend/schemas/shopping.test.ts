import { expect, test } from "vitest"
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
