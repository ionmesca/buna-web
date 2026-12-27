import { describe, expect, it } from "vitest"
import recipes from "../../catalog/recipes.json"
import { pictureFor, toStored, withPictures } from "./pictures"

const food = (name: string) => pictureFor(name)?.split("/").at(-1)?.replace(".webp", "")

describe("a food's picture", () => {
	it.each([
		["Garlic cloves", "garlic"],
		["ripe vine tomatoes", "tomato"],
		["cold unsalted butter", "butter"],
		["cornflour", "cornstarch"],
		["crème fraîche (full fat)", "creme-fraiche"],
		["2 limes", "lime"],
		["coriander", "cilantro"],
		["coriander seeds", "coriander"],
		["gluten-free pasta", "pasta"],
	])("%s shows %s", (name, picture) => {
		expect(food(name)).toBe(picture)
	})

	it.each(["walnut butter", "pasta water", "hand cream", "vegan bacon", "dairy-free cheese", ""])(
		"%s shows none, rather than another food's",
		(name) => {
			expect(food(name)).toBeUndefined()
		},
	)

	it("is there for nearly every ingredient in the catalog", () => {
		const names = recipes.flatMap((recipe) => recipe.ingredients.map((line) => line.name))
		const without = names.filter((name) => !pictureFor(name))
		expect(without.length / names.length).toBeLessThan(0.01)
	})
})

describe("rows", () => {
	const recipe = {
		imageUrl: "https://heybuna.com/catalog/images/1024/dal.webp",
		ingredients: [
			{ name: "garlic" },
			{ name: "garlic", imageUrl: "https://example.com/mine.jpg" },
			{ name: "moon dust" },
		],
	}

	it("get pictures as they are read, and keep one they came with", () => {
		const { ingredients } = withPictures("recipes", recipe)
		expect(ingredients.map((line) => line.imageUrl)).toEqual([
			pictureFor("garlic"),
			"https://example.com/mine.jpg",
			undefined,
		])
		expect(withPictures("shoppingItems", { name: "Limes" })).toHaveProperty("imageUrl")
		expect(withPictures("pantryItems", { name: "Limes" })).toHaveProperty("imageUrl")
		expect(withPictures("users", { name: "Olive" })).toEqual({ name: "Olive" })
	})

	it("are stored as they were, so reading one changes nothing", () => {
		expect(toStored(withPictures("recipes", recipe))).toBe(JSON.stringify(recipe))
	})

	it("keep a food's picture chosen as the recipe's own photo", () => {
		const oil = { title: "Garlic oil", imageUrl: pictureFor("garlic"), ingredients: [] }
		expect(toStored(oil)).toBe(JSON.stringify(oil))
	})
})
