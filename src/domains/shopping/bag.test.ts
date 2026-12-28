// The bag's rules: what can stand in it, that a thing keeps its place there, and what is left for each dish.
import { expect, test } from "vitest"
import { bagDishes, dishesOf, EMPTY_BAG, fillBag, isCutOut, PLACES } from "./bag"
import type { Grocery } from "./rules"

const FOOD = "https://heybuna.com/catalog/art/food"
const line = (id: string, more: Partial<Grocery> = {}): Grocery => ({
	id,
	name: id,
	checked: false,
	aisle: "produce",
	meals: [],
	version: 1,
	...more,
})

test("only what is cut out of its ground can stand in the bag or on the shelf", () => {
	expect(isCutOut(`${FOOD}/lime.webp`)).toBe(true)
	expect(isCutOut("https://heybuna.com/food-squares/lime.webp?v=2")).toBe(true)
	expect(isCutOut("https://example.com/photo-of-limes.jpg")).toBe(false)
	expect(isCutOut(undefined)).toBe(false)
})

test("a thing keeps its place whatever else comes and goes, and a free place is taken first", () => {
	const three = fillBag(EMPTY_BAG, ["a", "b", "c"])
	expect(three.places.slice(0, 4)).toEqual(["a", "b", "c", undefined])
	const less = fillBag(three, ["a", "c"])
	expect(less.places.slice(0, 3)).toEqual(["a", undefined, "c"])
	expect(fillBag(less, ["d", "a", "c"]).places.slice(0, 3)).toEqual(["a", "d", "c"])
	expect(fillBag(three, ["c", "b", "a"])).toBe(three)
})

test("once it is full the newest stands where the oldest did, which comes back when there is room", () => {
	const ids = Array.from({ length: PLACES }, (_, at) => `t${at}`)
	const full = fillBag(EMPTY_BAG, ids)
	const more = fillBag(full, [...ids, "new"])
	expect(more.places).toEqual(["new", ...ids.slice(1)])
	expect(fillBag(more, ids).places).toEqual(ids)
})

test("a line's dishes come from its ledger, each once, else from the meals' names", () => {
	const from = (id: string) => ({ origin: { kind: "recipe", id, title: `Dish ${id}` } })
	const sources = [from("r1"), from("r1"), { origin: { kind: "manual" } }, from("r2")]
	expect(dishesOf(line("a", { sources } as Partial<Grocery>)).map(({ id }) => id)).toEqual([
		"r1",
		"r2",
	])
	expect(dishesOf(line("a", { meals: ["Tacos"] }))).toEqual([{ id: "Tacos", title: "Tacos" }])
})

test("each dish says what is left to buy for it, and which of its things can stand by themselves", () => {
	const lines = [
		line("lime", { meals: ["Tacos", "Dal"], imageUrl: `${FOOD}/lime.webp`, checked: true }),
		line("cod", { meals: ["Tacos"], imageUrl: "https://example.com/cod.jpg" }),
		line("salt"),
	]
	expect(bagDishes(lines)).toEqual([
		{ id: "Tacos", title: "Tacos", total: 2, left: 1, foods: [`${FOOD}/lime.webp`] },
		{ id: "Dal", title: "Dal", total: 1, left: 0, foods: [`${FOOD}/lime.webp`] },
	])
})
