// The demo's Shopping list and pantry on top of the shared seed (../shopping.ts): its lines come from
// recipes that are really in the Library, every item has its picture, and the pantry is big enough to
// scroll.
import type { FakeDb } from "../../../src/backend/fake"
import { recipeCalled } from "./cookbook"
import { larder, larderPicture } from "./larder"

/** The shared seed's made-up recipe ids, as recipes the demo has. */
const FROM: Record<string, string> = {
	recipes_fish_tacos: "Fish tacos",
	recipes_bean_chilli: "Mexican red rice",
	recipes_lemon_chicken: "Weeknight chicken pie",
}

/** Name, amount, unit and the recipe it is for (or nobody's: added by hand). */
const MORE: ReadonlyArray<readonly [string, number?, string?, string?]> = [
	["Salmon fillets", 3, undefined, "Miso glazed salmon"],
	["Pak choi", 2, undefined, "Miso glazed salmon"],
	["Butternut squash", 1, undefined, "Lentil and squash soup"],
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

interface Source {
	origin: { kind: string; recipeId?: string; recipeTitle?: string }
}

export function dressKitchen(db: FakeDb, householdId: string, listId: string) {
	for (const item of db.all("shoppingItems")) {
		const sources = ((item.sources ?? []) as Source[]).map((source) => {
			const title = FROM[source.origin.recipeId ?? ""]
			if (!title) return source
			const recipeId = recipeCalled(db, title)._id
			return { ...source, origin: { kind: "recipe", recipeId, recipeTitle: title } }
		})
		db.patch(item._id, { sources, imageUrl: larderPicture(String(item.name)) })
	}
	for (const [name, amount, unit, recipeTitle] of MORE) {
		const origin = recipeTitle
			? { kind: "recipe", recipeId: recipeCalled(db, recipeTitle)._id, recipeTitle }
			: { kind: "you" }
		const { aisle, imageUrl } = larder(name)
		const line = { name, amount, unit, checked: false }
		const id = db.insert("shoppingItems", { ...line, listId, category: aisle, imageUrl })
		db.patch(id, { sources: [{ itemId: `${id}_0`, amount, unit, checked: false, origin }] })
	}
	for (const item of db.all("pantryItems"))
		db.patch(item._id, { imageUrl: larderPicture(String(item.name)) })
	for (const [name, confidence] of PANTRY) {
		const { aisle, imageUrl } = larder(name)
		const row = { householdId, name, category: aisle, confidence, excluded: false, imageUrl }
		db.insert("pantryItems", row)
	}
}
