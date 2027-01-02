import { describe, expect, test } from "vitest"
import { NO_FILTER } from "../browse"
import { filterOf } from "./search"

describe("the filter an address describes", () => {
	test("each choice once, whatever a link repeats", () => {
		const odd = {
			food: ["fish", "fish", "stones"],
			tags: ["quick", "quick"],
			cuisines: ["Thai", "Thai"],
		}
		expect(filterOf(odd)).toEqual({
			...NO_FILTER,
			foods: ["fish"],
			tags: ["quick"],
			cuisines: ["Thai"],
		})
	})

	test("one time: a long evening leaves out the short ones", () => {
		expect(filterOf({ evening: true, time: [30] })).toEqual({
			...NO_FILTER,
			maxMinutes: [],
			evening: true,
		})
		expect(filterOf({ time: [30] }).maxMinutes).toEqual([30])
	})
})
