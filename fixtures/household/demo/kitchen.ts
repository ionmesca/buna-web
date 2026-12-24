// The demo's Shopping list and pantry on top of the shared seed (../shopping.ts): its lines come from
// recipes that are really in the Library, every item has its picture, and the pantry is big enough to
// scroll.
import type { FakeDb } from "../../../src/backend/fake"
import { recipeCalled } from "./cookbook"
import { larder, larderPicture } from "./larder"

/** What the list buys for each recipe. The amounts are the recipe's own (its ingredients). */
const NEEDED: Record<string, readonly string[]> = {
	"Fish tacos": [
		"Limes",
		"Red cabbage",
		"Coriander",
		"Corn tortillas",
		"Cod fillets",
		"Greek yoghurt",
	],
	"Mexican red rice": ["Garlic", "Vegetable stock"],
	"Weeknight chicken pie": ["Chicken thighs"],
	"Miso glazed salmon": ["Salmon fillets"],
	"Miso salmon": ["Salmon fillets", "Pak choi"],
	"Lentil and squash soup": ["Butternut squash", "Garlic"],
}

/** Added by hand: on their own, or on top of what the recipes need (one more lime). */
const BY_HAND: ReadonlyArray<readonly [string, number?, string?]> = [
	["Limes", 1],
	["Black beans", 2, "tins"],
	["Frozen peas", 1, "bag"],
	["Kitchen paper"],
	["Lemon", 2],
	["Eggs", 12],
	["Oat milk", 2, "l"],
	["Olive oil"],
]

const PANTRY: ReadonlyArray<readonly [string, "staple" | "usual"]> = [
	["Black pepper", "staple"],
	["Garlic", "staple"],
	["Plain flour", "staple"],
	["Soy sauce", "staple"],
	["Dried oregano", "staple"],
	["Smoked paprika", "staple"],
	["Red lentils", "usual"],
	["Coconut milk", "usual"],
	["Chopped tomatoes", "usual"],
	["Quinoa", "usual"],
	["Dijon mustard", "usual"],
	["Beef stock", "usual"],
	["Frozen peas", "usual"],
	["Almonds", "usual"],
]

interface Need {
	amount?: number
	unit?: string
	origin: { kind: "you" } | { kind: "recipe"; recipeId: string; recipeTitle: string }
}

/** Every reason to buy something, by what it is. */
function needs(db: FakeDb): Map<string, Need[]> {
	const list = new Map<string, Need[]>()
	const add = (name: string, need: Need) => list.set(name, [...(list.get(name) ?? []), need])
	for (const [recipeTitle, names] of Object.entries(NEEDED)) {
		const recipe = recipeCalled(db, recipeTitle)
		for (const name of names) {
			const row = (recipe.ingredients as Array<{ displayName: string } & Need>).find(
				(ingredient) => ingredient.displayName === name,
			)
			if (!row) throw new Error(`“${recipeTitle}” does not use ${name}`)
			const origin = { kind: "recipe" as const, recipeId: recipe._id, recipeTitle }
			add(name, { amount: row.amount, unit: row.unit, origin })
		}
	}
	for (const [name, amount, unit] of BY_HAND) add(name, { amount, unit, origin: { kind: "you" } })
	return list
}

export function dressKitchen(db: FakeDb, householdId: string, listId: string) {
	for (const [name, reasons] of needs(db)) {
		// The shared seed's line keeps its id and its check; the rest are new.
		const seeded = db.all("shoppingItems").find((row) => row.name === name)
		const { aisle, imageUrl } = larder(name)
		const id = seeded?._id ?? db.insert("shoppingItems", { listId, name, category: aisle })
		const checked = seeded?.checked === true
		const known = reasons.flatMap((reason) => reason.amount ?? [])
		db.patch(id, {
			imageUrl,
			checked,
			amount: known.length > 0 ? known.reduce((sum, amount) => sum + amount) : undefined,
			unit: reasons[0]?.unit,
			sources: reasons.map((reason, index) => ({ itemId: `${id}_${index}`, checked, ...reason })),
		})
	}
	for (const item of db.all("pantryItems"))
		db.patch(item._id, { imageUrl: larderPicture(String(item.name)) })
	for (const [name, confidence] of PANTRY) {
		const { aisle, imageUrl } = larder(name)
		const row = { householdId, name, category: aisle, confidence, excluded: false, imageUrl }
		db.insert("pantryItems", row)
	}
}
