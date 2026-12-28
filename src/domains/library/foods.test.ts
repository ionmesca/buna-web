// What a recipe is mainly made of, read from the little a Library's card says.
import { expect, test } from "vitest"
import { FOODS, isMadeOf } from "./foods"
import type { LibraryRecipe } from "./types"

const foodsOf = (title: string, more: Partial<LibraryRecipe> = {}) => {
	const recipe = { id: "r", title, tags: [], timesMade: 0, addedAt: 0, archived: false, ...more }
	return FOODS.filter((food) => isMadeOf(recipe, food)).map((food) => food.id)
}

test.each([
	["Weeknight chicken pie", ["chicken"]],
	["Baked eggs with chorizo", ["eggs", "pork"]],
	["Eggplant parmigiana", []],
	["Tuna steaks with capers", ["fish"]],
	["Steak and chips", ["beef"]],
	["Cauliflower steak", []],
	["Cheesecake", []],
	["Butter beans on toast", ["beans"]],
])("%s", (title, foods) => {
	expect(foodsOf(title)).toEqual(foods)
})

test("the main ingredient and the tags count too", () => {
	expect(foodsOf("Sunday roast", { protein: "beef" })).toEqual(["beef"])
	expect(foodsOf("Green soup", { tags: ["vegan"] })).toEqual(["vegetables"])
})
