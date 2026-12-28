import { describe, expect, it } from "vitest"
import { SHELF } from "./agentBuna.testkit"
import { ALLERGENS } from "./bunaRecipes"
import {
	avoidOf,
	fits,
	isSameRule,
	plainFood,
	rulesFrom,
	soundsLikeAllergy,
	unknownRules,
} from "./kitchenFood"

const leftOut = (said: string) => avoidOf(rulesFrom(said)).leaveOut.sort()

describe("what somebody can't eat", () => {
	it.each([
		["peanuts", ["no peanuts"]],
		["Peanuts and kiwi", ["no peanuts", "kiwi"]],
		["Vegetarians", ["Vegetarians"]],
		["coeliac", ["coeliac"]],
		["fish, vegan", ["no fish", "vegan"]],
		["vegan, no soy", ["vegan", "no soy"]],
		["no eggs.", ["no eggs"]],
	])("%s becomes plain lines", (said, lines) => {
		expect(rulesFrom(said)).toEqual(lines)
		for (const line of lines) expect(plainFood(line)).toBeTruthy()
	})

	it("keeps an exception or a detail in the person's own words, and still leaves the food out", () => {
		for (const said of [
			"raw egg, cooked is fine",
			"nut allergy",
			"she can’t have dairy",
			"celiac disease",
			"peanuts, hospitalised last year",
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

	it("knows plurals, second names and words for many foods", () => {
		const count = (said: string) =>
			SHELF.filter((entry) => fits(entry, avoidOf(rulesFrom(said)))).length
		for (const [said, other] of [
			["vegetarians", "vegetarian"],
			["meats", "meat"],
			["no animal products", "vegan"],
			["chillies", "chilies"],
			["garbanzo", "chickpeas"],
			["maize", "corn"],
		])
			expect(count(said), said).toBe(count(other))
		for (const said of ["poultry", "legumes", "nightshades", "berries", "scallions"])
			expect(count(said), said).toBeLessThan(259)
		expect(avoidOf(["no nuts"]).words).toEqual(["pin"])
	})

	it("looks for the word itself, not only for its other names", () => {
		const has = (food: RegExp, said: string) =>
			SHELF.filter((entry) => fits(entry, avoidOf(rulesFrom(said)))).filter(({ recipe }) =>
				food.test(JSON.stringify(recipe.ingredients)),
			)
		for (const [said, food] of [
			["tomatoes", /tomato/i],
			["beans", /\bbeans?\b/i],
			["corn", /\bcorn\b/i],
			["onions", /onion|shallot/i],
			["potatoes", /potato/i],
			["garlic", /garlic/i],
		] as const)
			expect(
				has(food, said).map(({ title }) => title),
				said,
			).toEqual([])
		expect(has(/coconut milk/i, "milk").length).toBeGreaterThan(0)
	})

	it("takes two rules for one only when neither is wider", () => {
		for (const [a, b] of [
			["lactose", "no milk"],
			["nut allergy", "no nuts"],
			["coeliac", "no gluten"],
			["Fish", "no fish"],
		])
			expect(isSameRule(a, b), a).toBe(true)
		for (const [a, b] of [
			["no nuts", "no peanuts"],
			["no cheese", "no milk"],
			["no pork", "halal"],
			["no tuna", "no fish"],
			["severe allergy", "allergic"],
		])
			expect(isSameRule(a, b), a).toBe(false)
	})

	it("says which rule has a word that nothing here goes by", () => {
		const rules = [
			"penuts",
			"Erdnüsse",
			"花生",
			"E120",
			"Red 40",
			"severe allergy, carries an EpiPen",
		]
		expect(unknownRules(rules.flatMap(rulesFrom), SHELF)).toHaveLength(rules.length)
		expect(rulesFrom("E120")).toEqual(["E120"])
		const known = ["severe nut allergy, carries an EpiPen", "celiac disease", "no pork"]
		expect(unknownRules(known, SHELF)).toEqual([])
	})

	it("hears an allergy in what is said of a person, but not in a taste", () => {
		for (const said of [
			"no dairy",
			"peanuts make him ill",
			"can not eat egg",
			"gets hives from kiwi",
		])
			expect(soundsLikeAllergy(said), said).toBe(true)
		for (const said of [
			"8, picky",
			"doesn't like fish",
			"hates mushrooms",
			"not too spicy",
			"loves vegetarian curries",
			"willing to try anything",
		])
			expect(soundsLikeAllergy(said), said).toBe(false)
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
