import { expect, test } from "vitest"
import { longestWord } from "./longest-word"

test("a line can end at a space and after a hyphen", () => {
	expect(longestWord("Fish tacos")).toBe(5)
	expect(longestWord("Kichererbsen-Pfanne")).toBe(13)
	expect(longestWord("Ana", "Mother-in-law", "Bartholomew Fitzgerald")).toBe(11)
	expect(longestWord()).toBe(1)
})
