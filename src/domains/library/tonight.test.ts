// The rows over Everything and the dish in the cookie.
import { describe, expect, test } from "vitest"
import { ROOM_TO_CHOOSE, rowsFor, surprise } from "./tonight"
import type { Collection, LibraryRecipe } from "./types"

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 28, 17)
let next = 0
const recipe = (fields: Partial<LibraryRecipe> = {}): LibraryRecipe => {
	next += 1
	return {
		id: `r${next}`,
		title: `Dish ${next}`,
		tags: [],
		timesMade: 0,
		addedAt: next,
		archived: false,
		...fields,
	}
}
const many = (count: number, fields: Partial<LibraryRecipe> = {}) =>
	Array.from({ length: count }, () => recipe(fields))
const ids = (recipes: LibraryRecipe[] = []) => recipes.map((each) => each.id)
const row = (recipes: LibraryRecipe[], id: string, now = NOW, trial?: Collection) =>
	rowsFor(recipes, trial, now).find((each) => each.id === id)?.recipes

describe("the rows", () => {
	test("a Library seen at a glance has none", () => {
		expect(rowsFor(many(ROOM_TO_CHOOSE - 1, { minutes: 10 }), undefined, NOW)).toEqual([])
	})

	test("Quick tonight: dinners of twenty minutes, seven at most, others tomorrow", () => {
		const quick = many(20, { minutes: 20 })
		const rest = [
			recipe({ title: "Overnight oats", minutes: 5 }),
			recipe({ minutes: 10, tags: ["Dessert"] }),
			recipe({ minutes: 21 }),
			recipe(),
			recipe({ minutes: 10, archived: true }),
		]
		const today = ids(row([...rest, ...quick], "quick"))
		expect(today).toHaveLength(7)
		expect(ids(quick)).toEqual(expect.arrayContaining(today))
		expect(ids(row([...rest, ...quick], "quick", NOW + 60_000))).toEqual(today)
		expect(ids(row([...rest, ...quick], "quick", NOW + DAY))).not.toEqual(today)
	})

	test("Quick tonight: one word or many, a pudding is nobody's dinner", () => {
		const dinners = many(3, { minutes: 20 })
		const others = [
			"Dessert",
			"Desserts",
			"snacks",
			"Drinks",
			"smoothies",
			"ice-cream",
			"Ice creams",
		]
		const puddings = others.map((tag) => recipe({ minutes: 5, tags: [tag] }))
		expect(ids(row([...puddings, ...dinners], "quick")).sort()).toEqual(ids(dinners).sort())
	})

	test("Not cooked for a while: what they made most, a month ago or more", () => {
		const favourite = recipe({ timesMade: 9, lastMadeAt: NOW - 40 * DAY })
		const once = recipe({ timesMade: 1, lastMadeAt: NOW - 90 * DAY })
		const older = recipe({ timesMade: 1, lastMadeAt: NOW - 200 * DAY })
		const fresh = recipe({ timesMade: 20, lastMadeAt: NOW - 3 * DAY })
		const recipes = [once, fresh, older, favourite, ...many(10)]
		expect(ids(row(recipes, "rested"))).toEqual(ids([favourite, older, once]))
	})

	test("fewer than three is not a row", () => {
		const recipes = [...many(2, { minutes: 10 }), ...many(10)]
		expect(rowsFor(recipes, undefined, NOW)).toEqual([])
	})

	test("Want to Try has its own name and way in, without what was archived", () => {
		const recipes = many(12)
		const [first, gone, third, fourth] = recipes as [LibraryRecipe, ...LibraryRecipe[]]
		if (gone) gone.archived = true
		const trial = {
			id: "c1",
			name: "Want to Try",
			recipeIds: ids([first, gone, third, fourth] as LibraryRecipe[]),
		} as Collection
		const [only] = rowsFor(recipes, trial, NOW)
		expect(only).toMatchObject({ id: "trial", title: "Want to Try", collectionId: "c1" })
		expect(ids(only?.recipes)).toEqual(ids([first, third, fourth] as LibraryRecipe[]))
	})
})

describe("the cookie", () => {
	test("rather a dinner nobody has cooked these days, then any dinner, then anything", () => {
		const pudding = recipe({ tags: ["dessert"] })
		const recent = recipe({ timesMade: 1, lastMadeAt: NOW - DAY })
		const dinner = recipe()
		const recipes = [pudding, recent, dinner]
		const seen: string[] = []
		for (let press = 0; press < 3; press++) seen.push(surprise(recipes, seen, NOW)?.id ?? "")
		expect(seen).toEqual(ids([dinner, recent, pudding]))
	})

	test("all seen: again, but never the same one twice in a row", () => {
		const recipes = many(3)
		const seen = ids(recipes)
		const last = seen.at(-1)
		for (const at of [0, 0.5, 0.99])
			expect(surprise(recipes, seen, NOW, () => at)?.id).not.toBe(last)
	})

	test("one recipe is that one, none is none", () => {
		const [only] = many(1) as [LibraryRecipe]
		expect(surprise([only], [only.id], NOW)?.id).toBe(only.id)
		expect(surprise([], [], NOW)).toBeUndefined()
	})
})
