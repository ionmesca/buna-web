// What gives a food away in a recipe. A dish wrongly left out is a pity; one wrongly offered is not.
import { describe, expect, test } from "vitest"
import { foodOfRule, hasAny } from "./food-families"

describe("hasAny", () => {
	test.each([
		["Nuts", "2 tbsp peanut butter"],
		["Nuts", "a handful of mixed nuts"],
		["Nuts and sesame", "1 tbsp tahini"],
		["Nuts & sesame", "50 g flaked almonds"],
		["Tree nuts of any kind", "50 g walnuts"],
		["Milk", "250 g mascarpone"],
		["Milk", "200 g halloumi"],
		["Lactose", "1 tbsp crème fraîche"],
		["cow's milk", "100 g cheddar"],
		["Gluten", "2 tbsp soy sauce"],
		["Gluten", "4 brioche buns"],
		["Gluten", "1 baguette"],
		["Eggs", "2 tbsp mayo"],
		["Fish", "1 tsp Worcestershire sauce"],
		["Prawns", "200 g crab"],
		["Cashews", "50 g pistachios"],
		["Raw celery", "2 celery sticks"],
		["Soy", "200 g tofu"],
		["Strawberries", "200 g strawberries"],
		["Vegetarian", "2 chicken thighs"],
		["Coeliac disease", "400 g asparagus linguine"],
		["Celiac", "300 g plain flour"],
		["Halal", "100 g guanciale"],
		["Halal", "1 tbsp dry sherry"],
		["Kosher", "200 g king prawns"],
		["Alcohol", "120 ml dry white wine"],
		["Sulphites", "3 tbsp red wine vinegar"],
	])("%s: %s", (food, line) => {
		expect(hasAny(line, [food])).toBe(true)
	})

	test.each([
		["Eggs", "1 eggplant"],
		["Nuts", "1 butternut squash, 1 tsp nutmeg, 400 ml coconut milk"],
		["Milk", "400 ml coconut milk"],
		["Milk", "2 tbsp peanut butter and 1 tin butter beans"],
		["Gluten", "200 g rice noodles"],
		["Gluten", "8 corn tortillas"],
		["Kiwi", "1 tin tomatoes"],
		["Alcohol", "1 tbsp white wine vinegar"],
		["Pork", "120 ml dry white wine"],
	])("%s is not in %s", (food, line) => {
		expect(hasAny(line, [food])).toBe(false)
	})

	test("coconut milk beside real milk hides nothing", () => {
		expect(hasAny("400 ml coconut milk, 50 g butter", ["Milk"])).toBe(true)
	})
})

test.each([
	["Allergic to strawberries", "strawberries"],
	["Doesn't eat pork", "pork"],
	["Intolerant to lactose and eggs", "lactose and eggs"],
	["Vegetarian", "Vegetarian"],
	["Nuts only cooked", "Nuts only cooked"],
])("a rule in their own words is about a food: %s", (rule, food) => {
	expect(foodOfRule(rule)).toBe(food)
})
