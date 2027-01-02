// A kitchen on its first evening: one person, nothing planned, and the twelve starter dishes to choose
// from (their pictures are the demo's cut-outs). `connectAgent` is the made-up agent of `?demo=new`: it
// does what a connected one does through its set-up tool. Every person here is fictional.
import type { FakeDb } from "../../src/backend/fake"
import { setUp } from "../../src/backend/fake/handlers/kitchen"
import type { FakeContext } from "../../src/backend/fake/live-queries"
import { agentOf, isAgentKey } from "../../src/domains/onboarding/agents"
import { addDays } from "../../src/lib/days"
import { dishCutout } from "./demo/photos"
import { ingredient } from "./first-list"
import { HOUSEHOLD, type SeededHousehold, seedHousehold } from "./index"

export interface Starter {
	title: string
	picture: string
	minutes: number
	kind: string
	ingredients: string[]
	steps?: string[]
}

export const STARTERS: readonly Starter[] = [
	{
		title: "Red lentil curry",
		picture: "red-lentil-curry",
		minutes: 45,
		kind: "Curries",
		ingredients: ["360 g red lentils", "400 ml coconut milk", "4 garlic cloves", "1 lemon"],
		steps: [
			"Soften the garlic in a little oil.",
			"Add the lentils, the coconut milk and 600 ml water. Simmer for 25 minutes.",
			"Season, and finish with lemon juice.",
		],
	},
	{
		title: "Fish tacos",
		picture: "fish-tacos",
		minutes: 30,
		kind: "Tacos",
		ingredients: ["500 g white fish", "8 corn tortillas", "2 avocados", "2 limes"],
		steps: [
			"Season the fish and fry it for 3 minutes on each side.",
			"Warm the tortillas in a dry pan.",
			"Flake the fish into them, with avocado and a squeeze of lime.",
		],
	},
	{
		title: "French ratatouille",
		picture: "french-ratatouille",
		minutes: 60,
		kind: "Vegetable stews",
		ingredients: ["1 aubergine", "2 courgettes", "4 tomatoes", "1 onion"],
		steps: [
			"Cut everything into cubes.",
			"Fry the aubergine and the courgettes until golden.",
			"Add the onion and the tomatoes, and simmer for 30 minutes.",
		],
	},
	{
		title: "Beetroot borscht",
		picture: "beet-borscht",
		minutes: 70,
		kind: "Soups",
		ingredients: ["3 beetroots", "3 potatoes", "1 tin white beans", "1 bunch dill"],
		steps: [
			"Peel and grate the beetroots, and cube the potatoes.",
			"Cover with 1.5 l water and simmer for 40 minutes.",
			"Stir in the beans, and serve with dill.",
		],
	},
	{
		title: "Pizza margherita",
		picture: "italian-pizza-margherita",
		minutes: 40,
		kind: "Pizza and pasta",
		ingredients: ["500 g flour", "250 g mozzarella", "1 tin tomatoes", "1 bunch basil"],
		steps: [
			"Knead the flour with 325 ml water, salt and yeast. Let it rise for an hour.",
			"Roll it out, and spread the tomatoes and the mozzarella on it.",
			"Bake for 12 minutes, as hot as the oven goes. Basil at the end.",
		],
	},
	{
		title: "Fattoush",
		picture: "lebanese-fattoush",
		minutes: 25,
		kind: "Big salads",
		ingredients: ["2 pitta breads", "1 cucumber", "4 tomatoes", "1 bunch mint"],
		steps: [
			"Tear the pitta and toast it until crisp.",
			"Chop the cucumber, the tomatoes and the mint.",
			"Toss it all with oil, lemon and salt, just before you eat.",
		],
	},
	{
		title: "Oyakodon",
		picture: "oyakodon",
		minutes: 20,
		kind: "Rice bowls",
		ingredients: ["250 g chicken thighs", "4 eggs", "1 onion", "300 g rice"],
		steps: [
			"Cook the rice.",
			"Simmer the chicken and the onion in a little stock for 8 minutes.",
			"Pour the eggs over, cover for a minute, and serve on the rice.",
		],
	},
	{
		title: "Shakshuka",
		picture: "shakshuka",
		minutes: 30,
		kind: "Eggs for dinner",
		ingredients: ["6 eggs", "2 tins tomatoes", "1 red pepper", "1 onion"],
		steps: [
			"Soften the onion and the pepper.",
			"Add the tomatoes and simmer for 15 minutes.",
			"Make six hollows, crack the eggs in, and cover for 6 minutes.",
		],
	},
	{
		title: "Garlic butter salmon",
		picture: "garlic-butter-salmon",
		minutes: 20,
		kind: "Fish",
		ingredients: ["4 salmon fillets", "50 g butter", "2 garlic cloves", "1 lemon"],
		steps: [
			"Dry the salmon and season it.",
			"Fry it for 4 minutes, skin down, then 2 on the other side.",
			"Melt the butter with the garlic, and spoon it over with lemon.",
		],
	},
	{
		title: "Paneer butter masala",
		picture: "paneer-butter-masala",
		minutes: 45,
		kind: "Curries",
		ingredients: ["400 g paneer", "50 g butter", "4 tomatoes", "2 onions"],
		steps: [
			"Fry the paneer until golden, and take it out.",
			"Soften the onions in the butter, add the tomatoes, and simmer for 20 minutes.",
			"Blend the sauce, and warm the paneer in it.",
		],
	},
	{
		title: "Chicken tortilla soup",
		picture: "chicken-tortilla-soup",
		minutes: 40,
		kind: "Soups",
		ingredients: ["500 g chicken", "4 corn tortillas", "1 tin tomatoes", "1 lime"],
		steps: [
			"Simmer the chicken with the tomatoes in 1 l water for 25 minutes.",
			"Shred the chicken and put it back.",
			"Cut the tortillas into strips, fry them, and scatter them over with lime.",
		],
	},
	{
		title: "Buttermilk pancakes",
		picture: "buttermilk-pancakes",
		minutes: 25,
		kind: "Breakfast for dinner",
		ingredients: ["250 g flour", "300 ml buttermilk", "2 eggs", "50 g butter"],
		steps: [
			"Whisk the flour, the buttermilk and the eggs.",
			"Let it stand for 5 minutes.",
			"Fry small pancakes in butter, 2 minutes on each side.",
		],
	},
]

const fields = (dish: Starter) => ({
	title: dish.title,
	kind: dish.kind,
	times: { total: dish.minutes },
	ingredients: dish.ingredients.map(ingredient),
	steps: dish.steps?.map((text) => ({ text })),
	servings: 4,
	cutoutUrl: dishCutout(dish.picture),
	thumbnailUrl: dishCutout(dish.picture),
	imageUrl: dishCutout(dish.picture),
})

/** The dishes every new kitchen can choose from. */
export function seedStarters(db: FakeDb, dishes: readonly Starter[] = STARTERS): void {
	for (const dish of dishes)
		db.insert("catalogEntries", {
			...fields(dish),
			status: "approved",
			mealType: "dinner",
			sourceUrl: `https://recipes.example.test/${dish.picture}`,
		})
}

/** Nobody but the person who just signed up. */
export function onlyAna(db: FakeDb, { userIds }: SeededHousehold): void {
	for (const row of db.all("householdMembers")) if (row.userId !== userIds.ana) db.delete(row._id)
}

/** The household a moment after signing up, with the starter dishes to choose from. */
export function seedFirstKitchen(db: FakeDb, dishes?: readonly Starter[]): SeededHousehold {
	const household = seedHousehold(db)
	onlyAna(db, household)
	seedStarters(db, dishes)
	return household
}

export interface PretendAgent {
	key: string
	name: string
}

/** The agent picked in this tab, as the page keeps it; Claude when none was. */
export function pickedAgent(): PretendAgent {
	const kept = Object.keys(sessionStorage).find((key) => key.startsWith("buna.onboarding:"))
	const draft = JSON.parse((kept && sessionStorage.getItem(kept)) || "{}") as { agent?: string }
	return agentOf(isAgentKey(draft.agent) ? draft.agent : "claude")
}

const SAID = {
	people: [
		{ name: HOUSEHOLD.members[0].name },
		{ name: "Chris" },
		{ name: "Mia" },
		{ name: "Leo", cantEat: ["shellfish"] },
	],
	guesses: ["Quick on weeknights", "Mild for the kids"],
}

/** What a connected agent does in its chat: who eats here, its guesses, and the dinners it had already
 *  planned with them. */
export function connectAgent(ctx: FakeContext, by: PretendAgent): void {
	setUp(ctx, { ...SAID, by, askedCantEat: true })
	for (const title of ["Fish tacos", "French ratatouille"]) {
		const dish = STARTERS.find((each) => each.title === title)
		if (dish) bring(ctx, dish, { broughtBy: by })
	}
}

const bring = (ctx: FakeContext, dish: Starter, extra: Record<string, unknown> = {}) =>
	ctx.db.insert("recipes", {
		...fields(dish),
		slug: dish.picture,
		sourceUrl: `https://recipes.example.test/${dish.picture}`,
		...extra,
	})

const SUGGESTS = ["Garlic butter salmon", "Shakshuka", "Oyakodon", "Fattoush", "Beetroot borscht"]

/** What it does when it is asked to plan ahead: a dinner suggested for each open evening of the next five. */
export function suggestDinners(ctx: FakeContext, today: string): void {
	const plan = ctx.db.all("mealSlots").filter((slot) => slot.deletedAt === undefined)
	for (const [n, title] of SUGGESTS.entries()) {
		const date = addDays(today, n + 1)
		const dish = STARTERS.find((each) => each.title === title)
		if (!dish || plan.some((slot) => slot.date === date && slot.mealType === "dinner")) continue
		const known = ctx.db.all("recipes").find((recipe) => recipe.title === title)
		const recipeId = known?._id ?? bring(ctx, dish)
		ctx.db.insert("mealSlots", {
			householdId: ctx.db.all("households")[0]?._id,
			date,
			mealType: "dinner",
			status: "proposed",
			dishes: [{ dishId: `suggested${n}`, recipeId }],
			recipeId,
			alternatives: [],
		})
	}
}
