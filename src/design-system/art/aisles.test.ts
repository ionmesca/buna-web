import { describe, expect, test } from "vitest"
import { AISLES, aisleIcon } from "./aisles"

describe("the glyph an ingredient wears", () => {
	test("follows its aisle, whatever the case and whichever word the backend used", () => {
		expect(
			["Produce", "herbs", "poultry", "fish", "Dairy & eggs", "spices"].map(aisleIcon),
		).toEqual(["produce", "produce", "forkKnife", "seafood", "dairy", "packaged"])
	})

	test("is a bag when the aisle is unknown", () => {
		expect([undefined, "", "pet"].map(aisleIcon)).toEqual(["bag", "bag", "bag"])
	})

	test("is the same whether read from an aisle's own name or the store walk", () => {
		for (const { id, icon } of AISLES) expect(aisleIcon(id)).toBe(icon)
	})
})
