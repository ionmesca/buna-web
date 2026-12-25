import { expect, test } from "vitest"
import { parseShoppingSearch, patchShoppingSearch } from "./search"

test("the Shopping URL keeps the tab, grouping and sheet it names, and drops anything else", () => {
	expect(parseShoppingSearch({ tab: "pantry", group: "recipe", sheet: "add-pantry" })).toEqual({
		tab: "pantry",
		group: "recipe",
		sheet: "add-pantry",
	})
	expect(
		parseShoppingSearch({ tab: "freezer", group: 3, sheet: "delete-all", extra: "x" }),
	).toEqual({})
	// Written out, or the raw value would show through where the router lays one over the other.
	const raw = { sheet: "add" }
	expect({ ...raw, ...parseShoppingSearch(raw) }.sheet).toBeUndefined()
	expect(parseShoppingSearch({})).toEqual({})
})

test("a Shopping change keeps the shell's keys and lets a patch close the sheet", () => {
	const current = { ask: 1, tab: "groceries", sheet: "add-item", group: "aisle" }
	expect(patchShoppingSearch(current, { tab: "pantry", sheet: undefined })).toEqual({
		ask: 1,
		tab: "pantry",
		group: "aisle",
	})
	expect(patchShoppingSearch({ ask: 1, group: "sideways" }, { group: "recipe" })).toEqual({
		ask: 1,
		group: "recipe",
	})
})
