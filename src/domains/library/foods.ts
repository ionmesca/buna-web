// The foods of the Library's sentence ("We have some time and chicken"): what a recipe is mainly made
// of, read from its title, its main ingredient where the backend says it, and its tags. A word counts
// only as a word: "egg" is not in "eggplant". Pure.
import type { LibraryRecipe } from "./types"

export interface Food {
	id: string
	/** Its row in the menu; in the sentence it stands in lower case. */
	label: string
	/** public/art/food/<id>.webp */
	words: RegExp
}

const words = (list: string) => new RegExp(`\\b(${list.replaceAll(" ", "|")})s?\\b`, "i")

export const FOODS: readonly Food[] = [
	{ id: "chicken", label: "Chicken", words: words("chicken") },
	{
		id: "fish",
		label: "Fish",
		words: words(
			"fish fishcake salmon cod tuna trout mackerel haddock sardine anchovie anchovy prawn shrimp seafood squid mussel crab",
		),
	},
	{ id: "eggs", label: "Eggs", words: words("egg omelette omelet frittata shakshuka") },
	{
		id: "beef",
		label: "Beef",
		// A steak is beef unless it says what else it is.
		words:
			/\b(beef|brisket|veal|(?<!(tuna|salmon|pork|gammon|lamb|cauliflower|cabbage|celeriac) )steaks?)\b/i,
	},
	{
		id: "pork",
		label: "Pork",
		words: words("pork bacon ham sausage chorizo pancetta gammon prosciutto"),
	},
	{
		id: "beans",
		label: "Beans and lentils",
		words: words("bean lentil chickpea legume dal dhal falafel hummus"),
	},
	{
		id: "cheese",
		label: "Cheese",
		words: words("cheese halloumi paneer feta mozzarella ricotta parmesan dairy"),
	},
	{ id: "vegetables", label: "Vegetables", words: words("vegetable vegetarian vegan") },
]

export const foodOf = (id: string | undefined) => FOODS.find((food) => food.id === id)

export const isMadeOf = ({ title, protein = "", tags }: LibraryRecipe, food: Food) =>
	[title, protein, ...tags].some((text) => food.words.test(text))
