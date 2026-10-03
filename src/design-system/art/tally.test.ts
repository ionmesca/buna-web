import { describe, expect, it } from "vitest"
import { tallyLabel, tallyMarks } from "./tally"

describe("tallyMarks", () => {
	it("draws a first cook as one upright, centred as a one-row block", () => {
		expect(tallyMarks(1)).toEqual([
			{ d: "M23 42 C24.6 54 21.8 67 23.6 80", row: 0, group: 0, slash: false },
		])
	})

	it("closes a group of five with a slash across the four uprights", () => {
		const marks = tallyMarks(5)
		expect(marks.map((m) => m.d)).toEqual([
			"M23 42 C24.6 54 21.8 67 23.6 80",
			"M34 42 C35.6 54 32.8 67 34.6 80",
			"M45 42 C46.6 54 43.8 67 45.6 80",
			"M56 42 C57.6 54 54.8 67 56.6 80",
			"M17 73 C33 66 51 56 67 47",
		])
		expect(marks.at(-1)?.slash).toBe(true)
	})

	it("puts two groups on a row and centres two rows 46 apart", () => {
		const marks = tallyMarks(12)
		expect(marks).toHaveLength(12)
		expect(marks.filter((m) => m.slash)).toHaveLength(2)
		expect(marks[5]).toEqual({
			d: "M81 19 C82.6 31 79.8 44 81.6 57",
			row: 0,
			group: 1,
			slash: false,
		})
		expect(marks.at(-1)).toEqual({
			d: "M34 65 C35.6 77 32.8 90 34.6 103",
			row: 1,
			group: 0,
			slash: false,
		})
	})

	it("caps a long history at 30 marks, three rows, the newest last", () => {
		const marks = tallyMarks(31)
		expect(marks).toHaveLength(30)
		expect(new Set(marks.map((m) => m.row))).toEqual(new Set([0, 1, 2]))
		expect(marks[0]?.d).toBe("M23 -4 C24.6 8 21.8 21 23.6 34")
		expect(marks.at(-1)).toEqual({
			d: "M75 119 C91 112 109 102 125 93",
			row: 2,
			group: 1,
			slash: true,
		})
	})

	it("names the count", () => {
		expect(tallyLabel(1)).toBe("Cooked once")
		expect(tallyLabel(2)).toBe("Cooked twice")
		expect(tallyLabel(12)).toBe("Cooked 12 times")
	})
})
