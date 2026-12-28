import { expect, test } from "vitest"
import { clashWords } from "./allergies"

test("a clash is said in a few words: who, and what", () => {
	const peanut = { person: "Noah", allergy: "peanut", ingredient: "2 tbsp peanut butter" }
	expect(clashWords([peanut])).toBe("Noah: peanut")
	expect(clashWords([peanut, { ...peanut, ingredient: "50 g peanuts" }])).toBe("Noah: peanut")
	expect(
		clashWords([
			peanut,
			{ person: "Mia", allergy: "milk", ingredient: "yoghurt" },
			{ person: "Noah", allergy: "sesame", ingredient: "sesame oil" },
		]),
	).toBe("Noah: peanut, sesame · Mia: milk")
	expect(clashWords([{ allergy: "peanut", ingredient: "peanuts" }])).toBe("Allergy: peanut")
})
