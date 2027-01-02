import { readdirSync } from "node:fs"
import { expect, test } from "vitest"
import { cuisineName, DISHES, dishOf } from "./cuisines"
import { FOODS } from "./foods"

test("a cuisine has one name, however a recipe writes it", () => {
	expect(["italian", "Italian", " italian "].map(cuisineName)).toEqual(Array(3).fill("Italian"))
	expect(cuisineName("middle eastern")).toBe("Middle Eastern")
	expect(cuisineName("tex-mex")).toBe("Tex-Mex")
	expect(cuisineName("österreichisch")).toBe("Österreichisch")
})

test.each([
	["Italian", "pizza"],
	["Greek-Inspired", "gyros"],
	["Mexican-American", "taco"],
	// Words inside other cuisines' names.
	["Latin American", "empanada"],
	["Middle Eastern", "falafel"],
	["Central Asian", "plov"],
	["Southeast Asian", "noodles"],
	["Modern", undefined],
	["Romantic", undefined],
])("%s goes by: %s", (cuisine, dish) => {
	expect(dishOf(cuisine)).toBe(dish)
})

test("every dish and every main ingredient has its picture, and no picture is left over", () => {
	const pictures = (folder: string) => readdirSync(`public/art/${folder}`).sort()
	const files = (ids: string[]) => ids.map((id) => `${id}.webp`).sort()
	expect(pictures("cuisine")).toEqual(files(DISHES.map(([dish]) => dish)))
	expect(pictures("food")).toEqual(files(FOODS.map(({ id }) => id)))
})
