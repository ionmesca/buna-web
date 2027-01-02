import { describe, expect, it } from "vitest"
import { SHELF } from "./agentBuna.testkit"
import { ALLERGENS, wordsOf } from "./bunaRecipes"
import {
	avoidOf,
	fits,
	isSameRule,
	names,
	plainFood,
	rulesFrom,
	soundsLikeAllergy,
	unsureRules,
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

	it.each([
		"None",
		"none, thanks",
		"No.",
		"No allergies that we know of",
		"No dietary restrictions",
		"eats anything",
		"no known allergies",
		"Nothing",
		" ",
	])("%j is nothing to write", (said) => expect(rulesFrom(said)).toEqual([]))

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
		expect(avoidOf(["no nuts"]).words).toEqual(wordsOf("pine candlenut"))
	})

	it("keeps pork and alcohol apart, which the catalog has as one", () => {
		const fitting = (rule: string) =>
			SHELF.filter((entry) => fits(entry, avoidOf([rule]))).map(({ slug }) => slug)
		const [noPork, noAlcohol, halal] = ["no pork", "no alcohol", "halal"].map(fitting)
		expect(noPork).toContain("italian-spaghetti-alla-puttanesca")
		expect(noAlcohol).not.toContain("italian-spaghetti-alla-puttanesca")
		expect(noAlcohol).toContain("gennaro-spaghetti-carbonara")
		expect(noPork).not.toContain("gennaro-spaghetti-carbonara")
		// Its ragù says neither, so it is left out for both.
		for (const slugs of [noPork, noAlcohol, halal])
			expect(slugs).not.toContain("gennaro-family-lasagne")
		expect(noPork.filter((slug) => noAlcohol.includes(slug)).sort()).toEqual(halal.sort())
		const pork = /pork|\bham\b|bacon|pancetta|guanciale|sausage|\blard\b/i
		const named = SHELF.filter(({ recipe }) => pork.test(JSON.stringify(recipe.ingredients)))
		expect(named.filter(({ slug }) => noPork.includes(slug))).toEqual([])
		expect(names("Spaghetti with white wine", avoidOf(["no pork"]))).toBe(false)
		expect(names("Bacon and eggs", avoidOf(["no pork"]))).toBe(true)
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
			["potatoes", /potato|gnocchi/i],
			["chilli", /chill?i|gochu|sriracha/i],
			["bell peppers", /bell pepper|paprika/i],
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
			["dairy", "no milk"],
			["nut allergy", "no nuts"],
			["celiac", "coeliac"],
			["Fish", "no fish"],
		])
			expect(isSameRule(a, b), a).toBe(true)
		for (const [a, b] of [
			["no nuts", "no peanuts"],
			["no cheese", "no milk"],
			["no pork", "halal"],
			["no tuna", "no fish"],
			["raw fish", "fish allergy"],
			["lactose", "no milk"],
			["tree nuts", "no nuts"],
			["peanuts, traces are fine", "peanuts, not even traces"],
		])
			expect(isSameRule(a, b), a).toBe(false)
	})

	it("says which rule it can't be sure to read whole", () => {
		const rules = [
			"penuts",
			"Erdnüsse",
			"花生",
			"E120",
			"Red 40",
			"severe allergy, carries an EpiPen",
			"lamb",
			"fruit",
			"kidney disease",
			"no longer vegetarian",
		]
		expect(unsureRules(rules.flatMap(rulesFrom))).toHaveLength(rules.length)
		expect(rulesFrom("E120")).toEqual(["E120"])
		expect(rulesFrom("no longer vegetarian")).toEqual(["no longer vegetarian"])
		const known = ["severe nut allergy, carries an EpiPen", "celiac disease", "no pork"]
		expect(unsureRules(known)).toEqual([])
	})

	it("hears an allergy in what is said of a person, but not in a taste", () => {
		for (const said of [
			"no dairy",
			"peanuts make him ill",
			"can not eat egg",
			"gets hives from kiwi",
			"8, picky, no dairy",
			"loves pasta, dairy makes him ill",
			"a rash from strawberries",
			"vegan",
			"steers clear of shellfish",
			"peanuts could kill her",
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

it("a household's own dish may hide an allergen behind another name", () => {
	for (const [said, dish] of [
		["gluten", "Spaghetti"],
		["coeliac", "Chicken in panko"],
		["fish", "Worcestershire sauce"],
		["nuts", "Pesto"],
		["egg", "Asparagus with hollandaise"],
		["vegetarian", "Roast chicken"],
	])
		expect(names(dish, avoidOf(rulesFrom(said))), dish).toBe(true)
	expect(names("Tomato soup", avoidOf(rulesFrom("nuts, egg and fish")))).toBe(false)
})
