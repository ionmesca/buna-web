import { describe, expect, it } from "vitest"
import { SHELF } from "./agentBuna.testkit"
import { ALLERGENS } from "./bunaRecipes"
import { avoidOf, fits, plainFood, rulesFrom } from "./kitchenFood"

const leftOut = (said: string) => avoidOf(rulesFrom(said)).leaveOut.sort()

describe("what somebody can't eat", () => {
	it.each([
		["peanuts", ["no peanuts"]],
		["Peanuts and kiwi", ["no peanuts", "no kiwi"]],
		["nut allergy", ["no nut"]],
		["she can’t have dairy", ["no dairy"]],
		["celiac disease", ["no gluten"]],
		["vegan, no soy", ["vegan", "no soy"]],
		["no eggs.", ["no eggs"]],
	])("%s becomes plain lines", (said, lines) => {
		expect(rulesFrom(said)).toEqual(lines)
		for (const line of lines) expect(plainFood(line)).toBeTruthy()
	})

	it("keeps an exception or a detail in the person's own words, and still leaves the food out", () => {
		for (const said of [
			"raw egg, cooked is fine",
			"severe nut allergy, carries an EpiPen",
			"not allergic to nuts any more",
		]) {
			expect(rulesFrom(said)).toEqual([said])
			expect(plainFood(said)).toBeUndefined()
			expect(leftOut(said).length).toBeGreaterThan(0)
		}
	})

	it.each(["None", "none, thanks", "No.", "no known allergies", "Nothing", " "])(
		"%j is nothing to write",
		(said) => expect(rulesFrom(said)).toEqual([]),
	)

	it("reads widely: a word covers every allergen it may mean", () => {
		expect(leftOut("nuts")).toEqual(["nuts", "peanuts"])
		expect(leftOut("shell fish")).toEqual(["crustaceans", "molluscs"])
		expect(leftOut("seafood")).toEqual(["crustaceans", "fish", "molluscs"])
		expect(leftOut("lactose intolerant")).toEqual(["milk"])
		expect(leftOut("sulfites")).toEqual(["sulphites"])
		for (const allergen of ALLERGENS) expect(leftOut(allergen)).toContain(allergen)
	})

	it("leaves out every one of Buna's recipes that contains it, or may", () => {
		const without = (said: string) => SHELF.filter((entry) => fits(entry, avoidOf(rulesFrom(said))))
		const named = (list: typeof SHELF, food: RegExp) =>
			list.filter(({ recipe }) => food.test(JSON.stringify(recipe.ingredients)))
		for (const [said, food] of [
			["peanuts", /peanut/i],
			["kiwi and mushrooms", /mushroom|kiwi|shiitake/i],
			["aubergine", /aubergine|eggplant/i],
			["vegetarian", /chicken (breast|thigh)|minced beef|\bprawns?\b|salmon/i],
			["halal", /\b(bacon|pancetta|(red|white) wine(?! vinegar))\b/i],
		] as const) {
			expect(named(SHELF, food).length, said).toBeGreaterThan(0)
			expect(
				named(without(said), food).map(({ title }) => title),
				said,
			).toEqual([])
			expect(without(said).length, said).toBeGreaterThan(20)
		}
	})
})

it("knows the meal, diets and allergens of all of Buna's recipes", () => {
	expect(SHELF).toHaveLength(259)
	const words = new Set<string>(ALLERGENS)
	for (const { contains, mayContain } of SHELF)
		for (const allergen of [...contains, ...mayContain]) expect(words).toContain(allergen)
})
