import { expect, test } from "vitest"
import { parseShoppingSearch } from "./search"

test("the Shopping URL keeps the tab, grouping and sheet it names, and drops anything else", () => {
	expect(parseShoppingSearch({ tab: "pantry", group: "recipe", sheet: "add-pantry" })).toEqual({
		tab: "pantry",
		group: "recipe",
		sheet: "add-pantry",
	})
	expect(
		parseShoppingSearch({ tab: "freezer", group: 3, sheet: "delete-all", extra: "x" }),
	).toEqual({})
	expect(parseShoppingSearch({})).toEqual({})
})
