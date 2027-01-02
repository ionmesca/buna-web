// Local search, filters, shelves, covers and intake splitting (native CookbookView/ViewModel).
import { describe, expect, test } from "vitest"
import {
	everythingCount,
	filterFacets,
	isNarrowed,
	type LibraryFilter,
	libraryMatches,
	metaLine,
	NO_FILTER,
	splitIntake,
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
	const titles = (filter: Partial<LibraryFilter>) =>
		visibleRecipes(library, "", { ...NO_FILTER, ...filter }).map((r) => r.title)

	test("the choices of a group add up, and the groups narrow each other", () => {
		const tags = ["vegetarian", "quick"]
		expect(titles({ tags })).toEqual(["Lentil curry", "Tuna steak"])
		expect(titles({ tags, maxMinutes: [30] })).toEqual(["Tuna steak"])
		expect(titles({ tags, foods: ["beans"] })).toEqual(["Lentil curry"])
		expect(titles({ tags, foods: ["beans", "fish"] })).toEqual(["Lentil curry", "Tuna steak"])
		expect(titles({ tags, foods: ["beans"], maxMinutes: [30] })).toEqual([])
	})

	test("an old link's two times and two cuisines still mean what they said", () => {
		expect(titles({ maxMinutes: [30, 60] })).toEqual(["Lentil curry", "Tuna steak"])
		expect(titles({ cuisines: ["Indian", "Japanese"] })).toEqual(["Lentil curry", "Tuna steak"])
	})

	test("a cuisine written two ways is one choice, and finds both", () => {
		const two = [
			recipe({ title: "Gnocchi", cuisine: "Italian" }),
			recipe({ title: "Aglio e olio", cuisine: "italian" }),
			recipe({ title: "Toast", cuisine: " " }),
		]
		expect(filterFacets(two).cuisines).toEqual(["Italian"])
		const found = visibleRecipes(two, "", { ...NO_FILTER, cuisines: ["Italian"] })
		expect(found.map((r) => r.title)).toEqual(["Gnocchi", "Aglio e olio"])
	})

	test("an hour or more leaves the long ones", () => {
		expect(titles({ evening: true })).toEqual(["Chicken pie"])
		expect([NO_FILTER, { ...NO_FILTER, evening: true }].map(isNarrowed)).toEqual([false, true])
	})

	test("a time limit never matches a recipe that does not say how long it takes", () => {
		const untimed = [recipe({ title: "Mystery stew" })]
		expect(visibleRecipes(untimed, "", { ...NO_FILTER, maxMinutes: [60] })).toEqual([])
	})

	test("offers only what an active recipe answers to", () => {
		const { foods, ...rest } = filterFacets(library)
		expect(foods.map((food) => food.id)).toEqual(["chicken", "fish", "beans", "vegetables"])
		expect(rest).toEqual({
			maxMinutes: [20, 30, 45],
			evening: true,
			cuisines: ["Indian", "Japanese"],
			tags: ["batch cooking", "quick", "vegetarian"],
		})
		const named = recipe({ title: "Noodles", tags: ["Chicken", "egg", "Chicken Sunday"] })
		expect(filterFacets([named])).toMatchObject({
			foods: [{ id: "chicken" }, { id: "eggs" }],
			tags: ["Chicken Sunday"],
		})
		const [curry] = library
		expect(filterFacets(curry ? [curry] : [])).toMatchObject({ maxMinutes: [45], evening: false })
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
	test("holds at most 50 links at once, and names the ones for the next time", () => {
		const all = Array.from({ length: 52 }, (_, index) => `https://example.com/${index}`)
		expect(splitIntake(all.join("\n"))).toEqual({ links: all.slice(0, 50), more: all.slice(50) })
	})
})
