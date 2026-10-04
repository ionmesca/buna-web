import { describe, expect, test } from "vitest"
import {
	chipState,
	commitTyped,
	EVERYONE,
	echoFor,
	picksForTable,
	seatHelp,
	togglePick,
	typedPreview,
	visibleChips,
} from "./keep-off-ui"

describe("seats", () => {
	test("a pick for everyone reads as inherited, and cannot be untoggled, from a person's seat", () => {
		const picks = togglePick([], "Peanuts", EVERYONE)
		expect(chipState(picks, "Peanuts", EVERYONE)).toBe("picked")
		expect(chipState(picks, "Peanuts", "Mia")).toBe("inherited")
		expect(togglePick(picks, "Peanuts", "Mia")).toEqual(picks)
	})

	test("a person's own pick is theirs alone, and other seats see it unpicked", () => {
		const picks = togglePick([], "Sesame", "Mia")
		expect(chipState(picks, "Sesame", "Mia")).toBe("picked")
		expect(chipState(picks, "Sesame", EVERYONE)).toBe("unpicked")
		expect(chipState(picks, "Sesame", "Sam")).toBe("unpicked")
		expect(togglePick(picks, "Sesame", "Mia")).toEqual([])
	})

	test("the helper names the seat", () => {
		expect(seatHelp(EVERYONE)).toBe("Allergies and foods to skip, for the whole table.")
		expect(seatHelp("Mia")).toBe("Just for Mia. Dimmed ones apply to everyone.")
	})
})

describe("visibleChips", () => {
	test("three quick picks, all fourteen with More, and a pick from More stays when it closes", () => {
		expect(visibleChips([], false)).toEqual(["Peanuts", "Tree nuts", "Milk"])
		expect(visibleChips([], true)).toHaveLength(14)
		const picks = [
			{ item: "Celery", who: EVERYONE },
			{ item: "Coriander", who: "Sam" },
		]
		expect(visibleChips(picks, false)).toEqual([
			"Peanuts",
			"Tree nuts",
			"Milk",
			"Celery",
			"Coriander",
		])
	})
})

describe("typing a food", () => {
	test("synonyms widen and say so; plain words are saved as written", () => {
		expect(typedPreview("shellfish")).toBe("Shellfish adds Crustaceans and Molluscs")
		expect(typedPreview("coriander")).toBeNull()
		const picks = commitTyped([], "shellfish, coriander", "Sam")
		expect(picks).toEqual([
			{ item: "Crustaceans", who: "Sam" },
			{ item: "Molluscs", who: "Sam" },
			{ item: "Coriander", who: "Sam" },
		])
	})

	test("a word already kept off for everyone is not added again for a person", () => {
		const picks = commitTyped([{ item: "Milk", who: EVERYONE }], "dairy", "Mia")
		expect(picks).toEqual([{ item: "Milk", who: EVERYONE }])
	})
})

test("echo lists a person's own picks; picks for people who left the table go", () => {
	const picks = [
		{ item: "Peanuts", who: "Mia" },
		{ item: "Sesame", who: "Mia" },
		{ item: "Milk", who: EVERYONE },
		{ item: "Fish", who: "Leo" },
	]
	expect(echoFor(picks, "Mia")).toBe("Peanuts, sesame")
	expect(echoFor(picks, "Sam")).toBeNull()
	expect(picksForTable(picks, ["You", "Mia"])).toHaveLength(3)
})
