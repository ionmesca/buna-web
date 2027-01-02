import { describe, expect, test } from "vitest"
import { addDays } from "@/lib/days"
import { type BunasDish, type OwnRecipe, offerOf, ownDinners, type Plate } from "./offer"
import type { PlanMeal } from "./rows"

const TODAY = "2026-12-28"
const at = (n: number) => Date.parse(`${addDays(TODAY, n)}T18:00:00`)
const recipe = (title: string, over: Partial<OwnRecipe> = {}): OwnRecipe => ({
	_id: title,
	title,
	imageUrl: "https://photos.example.test/dish.webp",
	...over,
})
const meal = (recipeId: string, over: Partial<PlanMeal> = {}): PlanMeal => ({
	key: recipeId,
	slotId: recipeId,
	dishCount: 1,
	dishOrder: 0,
	title: recipeId,
	recipeId,
	mealType: "dinner",
	status: "cooked",
	date: addDays(TODAY, -20),
	alternatives: [],
	...over,
})
const plate = (over: Partial<Plate> = {}): Plate => ({ today: TODAY, ahead: [], past: [], ...over })
const titles = (dishes: Array<{ title: string }>) => dishes.map((dish) => dish.title)

describe("the household's own dinners", () => {
	test("what was never cooked and what is cooked again, in turn", () => {
		const own = ownDinners(
			[
				recipe("New"),
				recipe("Newer yet older"),
				recipe("Often", { timesMade: 9 }),
				recipe("Loved", { timesMade: 1 }),
				recipe("Third"),
			],
			plate({ past: [meal("Loved", { sentiment: "up" })] }),
		)
		expect(titles(own)).toEqual(["New", "Loved", "Newer yet older", "Often", "Third"])
		expect(own.filter((dish) => dish.loved).map((dish) => dish.title)).toEqual(["Loved"])
	})

	test("one that has only a picture of its ingredients comes after those with a photo", () => {
		const own = ownDinners(
			[recipe("Drawn", { drawn: true }), recipe("Photo"), recipe("Cooked", { timesMade: 2 })],
			plate(),
		)
		expect(titles(own)).toEqual(["Cooked", "Photo", "Drawn"])
	})

	test("nothing planned, just eaten, disliked, without a picture, or for another meal", () => {
		const own = ownDinners(
			[
				recipe("Planned"),
				recipe("Eaten on Saturday"),
				recipe("Made by hand", { lastMadeAt: at(-2) }),
				recipe("Disliked"),
				recipe("No picture", { imageUrl: undefined }),
				recipe("Blueberry muffins"),
				recipe("Overnight oats", { tags: ["Breakfast"] }),
				recipe("Left"),
			],
			plate({
				ahead: [meal("Planned", { status: "planned", date: TODAY })],
				past: [
					meal("Eaten on Saturday", { date: addDays(TODAY, -2) }),
					meal("Disliked", { sentiment: "down" }),
				],
			}),
		)
		expect(titles(own)).toEqual(["Left"])
	})

	test("a dinner that was skipped is offered again", () => {
		const skipped = meal("Soup", { status: "skipped", date: addDays(TODAY, -1) })
		expect(titles(ownDinners([recipe("Soup")], plate({ past: [skipped] })))).toEqual(["Soup"])
	})

	test("one from Buna's catalog has the dish by itself, any other only its photo", () => {
		const [own, bunas] = ownDinners(
			[
				recipe("Own", { photoUrl: "https://photos.example.test/big.webp" }),
				recipe("Saved", { photoUrl: "https://heybuna.com/catalog/photos/fish-tacos-1200.webp" }),
			],
			plate(),
		)
		expect(own).toMatchObject({ imageUrl: "https://photos.example.test/big.webp" })
		expect(own?.cutoutUrl).toBeUndefined()
		expect(bunas?.cutoutUrl).toBe("https://heybuna.com/catalog/cuts/fish-tacos-1000.webp")
	})
})

describe("with Buna's dishes", () => {
	const dish = (title: string, over: Partial<BunasDish> = {}): BunasDish => ({
		key: `buna:${title}`,
		title,
		minutes: 30,
		cutoutUrl: "https://heybuna.com/cut.webp",
		imageUrl: null,
		clashes: [],
		...over,
	})

	test("they fill up to eight, after the household's own", () => {
		const own = ownDinners([recipe("Soup")], plate())
		const many = Array.from({ length: 12 }, (_, n) => dish(`Dish ${n}`))
		const offer = offerOf(own, many, [])
		expect(offer).toHaveLength(8)
		expect(titles(offer).slice(0, 2)).toEqual(["Soup", "Dish 0"])
		expect(offer[1]).not.toHaveProperty("recipeId")
	})

	test("none that somebody can't eat, that an agent brought, that is saved already or has no picture", () => {
		const bunas = [
			dish("Prawn curry", { clashes: [{ person: "Leo" }] }),
			dish("Brought", { plannedBy: { name: "Claude" } }),
			dish("fish tacos "),
			dish("Nothing to see", { cutoutUrl: null }),
			dish("Left"),
		]
		expect(titles(offerOf([], bunas, [recipe("Fish tacos")]))).toEqual(["Left"])
	})

	test("nor their own, when it is one an agent brought that somebody can't eat", () => {
		const own = ownDinners([recipe("Fish tacos"), recipe("Soup")], plate())
		const brought = dish("Fish tacos", {
			plannedBy: { name: "Claude" },
			clashes: [{ person: "Leo" }],
		})
		expect(titles(offerOf(own, [brought], []))).toEqual(["Soup"])
	})
})
