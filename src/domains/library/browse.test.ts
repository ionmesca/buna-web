// Local search, filters, shelves, covers and intake splitting (native CookbookView/ViewModel).
import { describe, expect, test } from "vitest"
import {
	coverKind,
	everythingCount,
	filterFacets,
	libraryMatches,
	metaLine,
	NO_FILTER,
	splitIntake,
	toggleFilter,
	virtualShelves,
	visibleRecipes,
} from "./browse"
import type { LibraryRecipe } from "./types"

let next = 0
const recipe = (fields: Partial<LibraryRecipe>): LibraryRecipe => {
	next += 1
	return {
		id: `r${next}`,
		title: "Untitled",
		tags: [],
		timesMade: 0,
		addedAt: next,
		archived: false,
		...fields,
	}
}

const library = [
	recipe({ title: "Lentil curry", cuisine: "Indian", tags: ["vegetarian"], minutes: 40 }),
	recipe({ title: "Tuna steak", cuisine: "Japanese", tags: ["quick"], minutes: 20 }),
	recipe({ title: "Chicken pie", tags: ["batch cooking"], minutes: 90, timesMade: 2 }),
	recipe({ title: "Old lasagne", archived: true, tags: ["vegetarian"] }),
]

describe("what ⌘K finds", () => {
	const named = [{ id: "c1", name: "Weeknight curries" }]
	const names = (query: string) => {
		const found = libraryMatches(library, named, query)
		return [...found.recipes.map((r) => r.title), ...found.collections.map((c) => c.name)]
	}
	test("recipes, then collections and the kept shelves; archived recipes stay out", () => {
		expect(names("curr")).toEqual(["Lentil curry", "Weeknight curries"])
		expect(names("lasagne")).toEqual([])
		expect(names("ARCH")).toEqual(["Archived"])
	})
	test("a title that starts with the words comes first", () => {
		const pies = [recipe({ title: "Apple pie" }), recipe({ title: "Pie with leeks" })]
		expect(libraryMatches(pies, [], "pie").recipes.map((r) => r.title)).toEqual([
			"Pie with leeks",
			"Apple pie",
		])
	})
	test("nothing before something is typed, and never more than a screenful", () => {
		expect(names("  ")).toEqual([])
		const soups = Array.from({ length: 40 }, (_, n) => recipe({ title: `Soup ${n}` }))
		expect(libraryMatches(soups, [], "soup").recipes).toHaveLength(12)
	})
})

describe("searching the library", () => {
	test("matches title, cuisine or tag, ignoring case, and never shows archived recipes", () => {
		const titles = (query: string) => visibleRecipes(library, query, NO_FILTER).map((r) => r.title)
		expect(titles("CURRY")).toEqual(["Lentil curry"])
		expect(titles("japan")).toEqual(["Tuna steak"])
		expect(titles("vegetarian")).toEqual(["Lentil curry"])
		expect(titles("")).toEqual(["Lentil curry", "Tuna steak", "Chicken pie"])
	})
})

describe("filtering the library", () => {
	test("ORs inside a section and ANDs across sections", () => {
		let filter = toggleFilter(NO_FILTER, "tags", "vegetarian")
		filter = toggleFilter(filter, "tags", "quick")
		expect(visibleRecipes(library, "", filter).map((r) => r.title)).toEqual([
			"Lentil curry",
			"Tuna steak",
		])
		filter = toggleFilter(filter, "maxMinutes", 30)
		expect(visibleRecipes(library, "", filter).map((r) => r.title)).toEqual(["Tuna steak"])
		expect(toggleFilter(filter, "maxMinutes", 30).maxMinutes).toEqual([])
	})

	test("a time limit never matches a recipe that does not say how long it takes", () => {
		const untimed = [recipe({ title: "Mystery stew" })]
		expect(visibleRecipes(untimed, "", { ...NO_FILTER, maxMinutes: [60] })).toEqual([])
	})

	test("offers only the tags and cuisines active recipes use", () => {
		expect(filterFacets(library)).toEqual({
			tags: ["batch cooking", "quick", "vegetarian"],
			cuisines: ["Indian", "Japanese"],
		})
	})
})

test("shelves group cooked (latest first, then most made) and archived recipes", () => {
	const older = recipe({ title: "Soup", timesMade: 1, lastMadeAt: 10 })
	const newer = recipe({ title: "Pie", timesMade: 3, lastMadeAt: 20 })
	const datedOnly = recipe({ title: "Stew", timesMade: 0, lastMadeAt: 15 })
	const undatedOnce = recipe({ title: "Dal", timesMade: 1 })
	const undatedTwice = recipe({ title: "Curry", timesMade: 2 })
	const gone = recipe({ title: "Gone", archived: true, timesMade: 4 })
	const [cooked, archived] = virtualShelves([
		older,
		undatedOnce,
		newer,
		datedOnly,
		undatedTwice,
		gone,
	])
	expect(cooked?.recipes.map((r) => r.title)).toEqual(["Pie", "Stew", "Soup", "Curry", "Dal"])
	expect(archived?.recipes.map((r) => r.title)).toEqual(["Gone"])
})

test("a photoless shelf's cover draws its commonest dish, and a photo anywhere means no tag", () => {
	expect(
		coverKind([{ title: "Tomato soup" }, { title: "Pea soup" }, { title: "Pasta bake" }]),
	).toBe("soup")
	expect(coverKind([{ title: "Pasta bake" }, { title: "Tomato soup" }])).toBe("pasta")
	expect(coverKind([{ title: "Tomato soup", imageUrl: "https://example.com/a.jpg" }])).toBe(
		undefined,
	)
	expect(coverKind([{ title: "Something nice" }])).toBe(undefined)
})

test("the card meta line reads time, then cuisine", () => {
	expect(metaLine({ minutes: 40, cuisine: "Italian" })).toBe("40 min · Italian")
	expect(metaLine({ minutes: 90 })).toBe("1 hr 30 min")
	expect(metaLine({})).toBe("")
	expect(everythingCount(48, true)).toBe("48+")
})

describe("a paste", () => {
	test("is links when it holds any: each once, without trailing punctuation", () => {
		expect(
			splitIntake(
				"Try https://example.com/a, and https://example.com/b. Also https://example.com/a",
			),
		).toEqual({ links: ["https://example.com/a", "https://example.com/b"] })
	})
	test("is recipe text when it holds no link", () => {
		expect(splitIntake("  Pancakes\n2 eggs\nMix and fry  ")).toEqual({
			links: [],
			text: "Pancakes\n2 eggs\nMix and fry",
		})
		expect(splitIntake("   ")).toEqual({ links: [] })
	})
})
