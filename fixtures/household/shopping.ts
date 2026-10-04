// Ana's Kitchen's Shopping list and pantry (fictional). The list runs on the ledger: each line
// carries `sources`, two lines are shared by two recipes, two lines were added by hand, and three
// are checked. The pantry has staples and usual items; three staples were left off the list
// because the planned meals leaned on them ("Already in your pantry"). Started by P0.3 for the
// sample action (limes, tortillas, beans keep their keys); the Shopping package owns it.
import type { FakeDb } from "../../src/backend/fake"
import type { SeededHousehold } from "./index"

export const SHARE_TOKEN = "share-anas-kitchen"

const RECIPES = {
	tacos: { id: "recipes_fish_tacos", title: "Fish tacos with lime slaw" },
	chilli: { id: "recipes_bean_chilli", title: "Black bean chilli" },
	chicken: { id: "recipes_lemon_chicken", title: "Lemon herb chicken" },
} as const

type RecipeKey = keyof typeof RECIPES

export interface SeededShopping {
	listId: string
	items: { limes: string; tortillas: string; beans: string; garlic: string; paper: string }
	pantry: { oil: string; salt: string; cumin: string; honey: string; rice: string }
}

interface Line {
	name: string
	category: string
	checked?: boolean
	amount?: number
	unit?: string
	from: Array<[RecipeKey | "you", number?, string?]>
}

const LINES: Record<string, Line> = {
	limes: {
		name: "Limes",
		category: "produce",
		amount: 4,
		from: [
			["tacos", 3],
			["chicken", 1],
		],
	},
	garlic: { name: "Garlic", category: "produce", from: [["chilli"], ["chicken"]] },
	cabbage: { name: "Red cabbage", category: "produce", amount: 0.5, from: [["tacos", 0.5]] },
	coriander: {
		name: "Coriander",
		category: "herbs",
		amount: 1,
		unit: "bunch",
		from: [["tacos", 1, "bunch"]],
	},
	tortillas: { name: "Corn tortillas", category: "bakery", amount: 8, from: [["tacos", 8]] },
	chicken: {
		name: "Chicken thighs",
		category: "poultry",
		amount: 800,
		unit: "g",
		from: [["chicken", 800, "g"]],
	},
	cod: {
		name: "Cod fillets",
		category: "fish",
		amount: 500,
		unit: "g",
		checked: true,
		from: [["tacos", 500, "g"]],
	},
	yoghurt: {
		name: "Greek yoghurt",
		category: "dairy",
		amount: 250,
		unit: "g",
		from: [["tacos", 250, "g"]],
	},
	beans: {
		name: "Black beans",
		category: "canned",
		amount: 2,
		unit: "tins",
		checked: true,
		from: [["chilli", 2, "tins"]],
	},
	stock: {
		name: "Vegetable stock",
		category: "pantry",
		amount: 500,
		unit: "ml",
		from: [["chilli", 500, "ml"]],
	},
	peas: {
		name: "Frozen peas",
		category: "frozen",
		amount: 1,
		unit: "bag",
		from: [["you", 1, "bag"]],
	},
	paper: { name: "Kitchen paper", category: "household", checked: true, from: [["you"]] },
}

export function seedShopping(db: FakeDb, { householdId }: SeededHousehold): SeededShopping {
	const listId = db.insert("shoppingLists", {
		householdId,
		status: "active",
		name: "Groceries",
		shareToken: SHARE_TOKEN,
		layoutConfig: { groupBy: "category" },
	})
	const ids: Record<string, string> = {}
	for (const [key, line] of Object.entries(LINES)) {
		const id = db.insert("shoppingItems", {
			listId,
			name: line.name,
			category: line.category,
			checked: line.checked ?? false,
			amount: line.amount,
			unit: line.unit,
		})
		const sources = line.from.map(([origin, amount, unit], index) => ({
			itemId: `${id}_${index}`,
			amount,
			unit,
			checked: line.checked ?? false,
			origin:
				origin === "you"
					? { kind: "you" }
					: { kind: "recipe", recipeId: RECIPES[origin].id, recipeTitle: RECIPES[origin].title },
		}))
		db.patch(id, { sources })
		ids[key] = id
	}
	const pantry = (name: string, category: string, confidence: string, excluded = false) =>
		db.insert("pantryItems", { householdId, name, category, confidence, excluded })
	return {
		listId,
		items: {
			limes: ids.limes ?? "",
			tortillas: ids.tortillas ?? "",
			beans: ids.beans ?? "",
			garlic: ids.garlic ?? "",
			paper: ids.paper ?? "",
		},
		pantry: {
			oil: pantry("Olive oil", "oils", "staple", true),
			salt: pantry("Sea salt", "spices", "staple", true),
			cumin: pantry("Ground cumin", "spices", "staple", true),
			honey: pantry("Honey", "pantry", "usual"),
			rice: pantry("Basmati rice", "grains", "usual"),
		},
	}
}
