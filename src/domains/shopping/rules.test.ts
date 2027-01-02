// Shopping's pure rules, mirrored from native GroceryGroups / GroceryCategory / PantryViewModel:
// aisles in store-walk order, By recipe with "Added by you" last and shared lines under both
// recipes, sections that resolve by id against the list as it stands, and the pantry's two groups.
import { describe, expect, test } from "vitest"
import { exclusionDigest, pantryGroups } from "./pantry/rules"
import {
	ADDED_BY_YOU,
	aisleOf,
	amountsOf,
	checkedCount,
	findSection,
	type Grocery,
	type GrocerySource,
	movingKeys,
	removeAllCopy,
	sectionsFor,
	staleLine,
} from "./rules"
import { amountText } from "./ui/amount"

const recipe = (id: string, title: string, amount?: number, unit?: string): GrocerySource => ({
	origin: { kind: "recipe", id, title },
	itemId: `${id}-${title.length}`,
	amount,
	unit,
})
const you = (amount?: number): GrocerySource => ({ origin: { kind: "you" }, amount })

const line = (id: string, aisle: Grocery["aisle"], extra: Partial<Grocery> = {}): Grocery => ({
	id,
	name: id,
	aisle,
	checked: false,
	meals: [],
	version: 1,
	...extra,
})

describe("aisles", () => {
	test("the backend's free-form categories land on the store walk, unknowns in Other", () => {
		expect(aisleOf("Fruit")).toBe("produce")
		expect(aisleOf("herbs")).toBe("produce")
		expect(aisleOf("poultry")).toBe("meat")
		expect(aisleOf("fish")).toBe("seafood")
		expect(aisleOf("Dairy & eggs")).toBe("dairy")
		expect(aisleOf("spices")).toBe("pantry")
		expect(aisleOf("drinks")).toBe("beverages")
		expect(aisleOf("cleaning")).toBe("household")
		expect(aisleOf("pet")).toBe("other")
		expect(aisleOf(undefined)).toBe("other")
	})

	test("By aisle walks the store in order, skips empty aisles and never moves a checked row", () => {
		const lines = [
			line("milk", "dairy"),
			line("limes", "produce", { checked: true }),
			line("rice", "pantry"),
			line("basil", "produce"),
		]
		const sections = sectionsFor(lines, "aisle")
		expect(sections.map((s) => [s.title, s.rows.map((r) => r.line.id)])).toEqual([
			["Produce", ["limes", "basil"]],
			["Dairy", ["milk"]],
			["Pantry", ["rice"]],
		])
		expect(sections[0]).toMatchObject({ done: 1, total: 2, checkedIds: ["limes"] })
		expect(sections[0]?.label).toBe("Produce, 1 of 2 checked. Section actions.")
	})
})

describe("How much of a line to buy", () => {
	const byHand = (amount?: number, unit?: string): GrocerySource => ({ ...you(amount), unit })

	test("the backend's total wins, whatever the sources say", () => {
		const sources = [recipe("r1", "Cheesecake", 230, "g"), byHand(70, "g")]
		expect(amountsOf({ amount: 300, unit: "g", sources })).toEqual([{ value: 300, unit: "g" }])
	})

	test("units with no common total stand side by side, one amount per unit", () => {
		const sources = [
			byHand(1, "cup"),
			recipe("r1", "Cheesecake", 230, "g"),
			recipe("r2", "Goulash", 100, "g"),
		]
		const both = [
			{ value: 1, unit: "cup" },
			{ value: 330, unit: "g" },
		]
		expect(amountsOf({ sources })).toEqual(both)
		const [dairy] = sectionsFor([line("sour cream", "dairy", { sources })], "aisle")
		expect(dairy?.rows[0]?.amounts).toEqual(both)
		expect(amountText(both, "original")).toBe("1 cup + 330 g")
		expect(amountText(both, "metric")).toBe("240 ml + 330 g")
	})

	test("one share unknown, and none is shown: the rest would read as all of it", () => {
		const sources = [you(), recipe("r1", "Cheesecake", 230, "g")]
		expect(amountsOf({ sources })).toEqual([])
	})

	test("nothing known says nothing", () => {
		expect(amountsOf({ sources: [you()] })).toEqual([])
		expect(amountsOf({})).toEqual([])
		expect(amountText([], "original")).toBeUndefined()
	})
})

describe("By recipe", () => {
	const lines = [
		line("broccoli", "produce", {
			amount: 2,
			unit: "bunch",
			sources: [
				recipe("r1", "Sheet-pan chicken", 1, "bunch"),
				recipe("r2", "Grain bowl", 1, "bunch"),
			],
		}),
		line("garlic", "produce", {
			sources: [recipe("r3", "Ragù"), recipe("r1", "Sheet-pan chicken")],
		}),
		line("water", "beverages", { amount: 6, sources: [you(6)] }),
		line("mystery", "other", { amount: 3, sources: [] }),
		line("salmon", "seafood", { sources: [recipe("r2", "Grain bowl", 4)] }),
	]

	test("one section per recipe in first-seen order, Added by you last", () => {
		const sections = sectionsFor(lines, "recipe")
		expect(sections.map((s) => s.title)).toEqual([
			"Sheet-pan chicken",
			"Grain bowl",
			"Ragù",
			ADDED_BY_YOU,
		])
	})

	test("a line two recipes need shows under both, each with that recipe's own amount", () => {
		const sections = sectionsFor(lines, "recipe")
		const shown = (title: string) =>
			sections.find((s) => s.title === title)?.rows.map((r) => [r.line.id, ...r.amounts])
		expect(shown("Sheet-pan chicken")).toEqual([
			["broccoli", { value: 1, unit: "bunch" }],
			["garlic"],
		])
		expect(shown("Grain bowl")).toEqual([
			["broccoli", { value: 1, unit: "bunch" }],
			["salmon", { value: 4, unit: undefined }],
		])
		// A ledger line with no origins keeps its own amount: that is all we know about it.
		expect(shown(ADDED_BY_YOU)).toEqual([
			["water", { value: 6, unit: undefined }],
			["mystery", { value: 3, unit: undefined }],
		])
	})

	test("lines another section also wants are shared, and Remove all never takes them", () => {
		const chicken = findSection(lines, "recipe", "r1")
		expect(chicken?.sharedIds.sort()).toEqual(["broccoli", "garlic"])
		expect(chicken?.removableIds).toEqual([])
		const ragu = findSection(lines, "recipe", "r3")
		expect(ragu?.removableIds).toEqual([])
		const you = findSection(lines, "recipe", ADDED_BY_YOU)
		expect(you?.removableIds).toEqual(["water", "mystery"])
	})

	test("a household without the ledger groups by the first meal, the rest under Added by you", () => {
		const bridge = [
			line("lemons", "produce", { meals: ["Miso salmon", "Lamb"] }),
			line("roll", "household"),
			line("miso", "pantry", { meals: ["Miso salmon"] }),
		]
		expect(
			sectionsFor(bridge, "recipe").map((s) => [s.title, s.rows.map((r) => r.line.id)]),
		).toEqual([
			["Miso salmon", ["lemons", "miso"]],
			[ADDED_BY_YOU, ["roll"]],
		])
	})

	test("row keys stay unique across sections, so React never confuses two appearances", () => {
		const keys = sectionsFor(lines, "recipe").flatMap((s) => s.rows.map((r) => r.key))
		expect(new Set(keys).size).toBe(keys.length)
	})
})

describe("resolving a section at the moment of a tap", () => {
	const lines = [line("limes", "produce", { checked: true }), line("milk", "dairy")]

	test("finds it by id under the grouping it was opened in, else nothing", () => {
		expect(findSection(lines, "aisle", "produce")?.checkedIds).toEqual(["limes"])
		expect(findSection(lines, "aisle", "frozen")).toBeUndefined()
		expect(findSection(lines, "recipe", "produce")).toBeUndefined()
	})

	test("Remove all explains what stays and refuses an empty removal", () => {
		const both = [
			line("garlic", "produce", { sources: [recipe("r3", "Ragù"), recipe("r1", "Chicken")] }),
			line("tomatoes", "produce", { sources: [recipe("r3", "Ragù")] }),
		]
		const ragu = findSection(both, "recipe", "r3")
		if (!ragu) throw new Error("no section")
		expect(removeAllCopy(ragu)).toEqual({
			button: "Remove 1 item",
			note: "1 item is also needed for another meal, so it stays.",
		})
		const chicken = findSection(both, "recipe", "r1")
		if (!chicken) throw new Error("no section")
		expect(removeAllCopy(chicken)).toEqual({
			button: null,
			note: "Everything here is also needed for another meal, so it stays.",
		})
	})
})

test("checked count counts lines, not appearances", () => {
	expect(checkedCount([line("a", "produce", { checked: true }), line("b", "dairy")])).toBe(1)
})

describe("the staleness line", () => {
	const now = Date.UTC(2026, 9, 4, 12)
	test("names when the list stopped updating, or says only that it may be out of date", () => {
		expect(staleLine(now - 2 * 3_600_000, now)).toBe("This list stopped updating 2 hours ago.")
		expect(staleLine(now - 30_000, now)).toBe("This list stopped updating just now.")
		expect(staleLine(undefined, now)).toBe("This list may be out of date.")
	})
})

test("the pantry splits into Staples and Usually have, keeping each group's order", () => {
	const groups = pantryGroups([
		{ id: "oil", confidence: "staple" },
		{ id: "honey", confidence: "usual" },
		{ id: "salt", confidence: "staple" },
	])
	expect(groups.map((g) => [g.title, g.items.map((i) => i.id)])).toEqual([
		["Staples", ["oil", "salt"]],
		["Usually have", ["honey"]],
	])
	expect(pantryGroups([{ id: "honey", confidence: "usual" }]).map((g) => g.title)).toEqual([
		"Usually have",
	])
})

test("the pantry notice's dismissal is about one set of staples, in any order", () => {
	expect(exclusionDigest(["b", "a"])).toBe(exclusionDigest(["a", "b"]))
	expect(exclusionDigest(["a", "b"])).not.toBe(exclusionDigest(["a", "b", "c"]))
	expect(exclusionDigest(["a"])).toMatch(/^[0-9a-f]+$/)
})

test("a line keeps its name when the list is regrouped; under a second recipe it is another", () => {
	const lines = [
		line("limes", "produce", { sources: [recipe("r1", "Tacos"), recipe("r2", "Curry")] }),
		line("cod", "seafood", { sources: [recipe("r1", "Tacos")] }),
	]
	const names = (grouping: "aisle" | "recipe") => [
		...movingKeys(sectionsFor(lines, grouping)).values(),
	]
	expect(names("aisle")).toEqual(["limes", "cod"])
	expect(names("recipe")).toEqual(["limes", "cod", "limes#1"])
})
