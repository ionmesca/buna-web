import { expect, test } from "vitest"
import { isDinner } from "./dinner"

test("a dinner, by its tags and its name", () => {
	expect(isDinner({ title: "Meatballs in tomato sauce", tags: ["Italian"] })).toBe(true)
	expect(isDinner({ title: "Chicken with peanut sauce" })).toBe(true)
	expect(isDinner({ title: "Cranberry-glazed turkey" })).toBe(true)
	expect(isDinner({ title: "Marinara", tags: ["Sauces"] })).toBe(false)
	expect(isDinner({ title: "Focaccia", tags: ["Baking"] })).toBe(false)
	expect(isDinner({ title: "Blueberry muffins" })).toBe(false)
	expect(isDinner({ title: "Shakshuka", tags: ["Breakfast"] })).toBe(false)
})
