// Ana's Kitchen's active Shopping list: three groceries, one already checked. Started by P0.3 for
// the sample action; the Shopping package owns and grows it.
import type { FakeDb } from "../../src/backend/fake"
import type { SeededHousehold } from "./index"

export interface SeededShopping {
	listId: string
	items: { limes: string; tortillas: string; beans: string }
}

export function seedShopping(db: FakeDb, { householdId }: SeededHousehold): SeededShopping {
	const listId = db.insert("shoppingLists", { householdId, status: "active", name: "Groceries" })
	const item = (name: string, category: string, checked: boolean) =>
		db.insert("shoppingItems", { listId, name, category, checked })
	return {
		listId,
		items: {
			limes: item("Limes", "Produce", false),
			tortillas: item("Corn tortillas", "Bakery", false),
			beans: item("Black beans", "Pantry", true),
		},
	}
}
