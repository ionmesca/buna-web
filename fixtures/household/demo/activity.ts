// The demo's Activity: what Claude, Buna and the three of them did lately, beside the cooks (./cookbook.ts),
// which tell themselves. Undo on Claude's dinners really takes them off the plan.
import type { FakeDb } from "../../../src/backend/fake"
import type { Teller, Told } from "../../../src/backend/fake/handlers/library-activity"
import type { SeededPlan } from "../plan"
import { recipeCalled } from "./cookbook"

const HOUR = 3_600_000

const CLAUDE: Teller = { kind: "app", name: "Claude" }
const BUNA: Teller = { kind: "buna" }
const person = (name: string): Teller => ({ kind: "member", name })

export function seedDemoActivity(
	db: FakeDb,
	householdId: string,
	now: number,
	slots: SeededPlan["slots"],
) {
	// The Library's own seed tells of another household's week.
	for (const row of db.all("auditLog")) db.delete(row._id)
	const recipes = (...titles: string[]) =>
		titles.map((title) => ({ recipeId: String(recipeCalled(db, title)._id) }))
	const tell = (hoursAgo: number, by: Teller, told: Told, details = {}) =>
		db.insert("auditLog", { householdId, by, told, details, createdAt: now - hoursAgo * HOUR })
	const change = (runId: string, entityId: string, before: object, undoneBy?: string) =>
		db.insert("changeRows", {
			runId,
			entityId,
			before,
			absent: [],
			undone: undoneBy !== undefined,
			undoneBy,
		})

	for (const slot of [slots.tomorrowDinner, slots.twoDishDinner, slots.weekThree])
		change("demo_dinners", slot, { deletedAt: now })
	tell(
		1,
		CLAUDE,
		{
			what: "planned",
			dishes: recipes("Miso glazed salmon", "Fish tacos", "Slow roast lamb shoulder"),
			mealType: "dinner",
		},
		{ runId: "demo_dinners", reason: "You asked for quick ones, and a roast for the party" },
	)
	tell(3, person("Chris"), { what: "listed", names: ["Limes", "Tortillas"] })
	tell(3.4, person("Chris"), { what: "listed", names: ["Kitchen paper"] })
	tell(
		27,
		BUNA,
		{ what: "filed", dishes: recipes("Shakshuka"), collection: "Want to Try" },
		{ reason: "You liked it twice" },
	)
	tell(29, person("Ana"), { what: "stocked", names: ["Quinoa", "Chickpeas"] })
	change("demo_swap", slots.pastCooked, {}, "demo_swap_back")
	tell(
		51,
		CLAUDE,
		{
			what: "swapped",
			dishes: recipes("Beef ragu with pappardelle"),
			was: "Pizza night",
			mealType: "dinner",
		},
		{ runId: "demo_swap" },
	)
	tell(76, person("Ana"), { what: "saved", dishes: recipes("Lentil curry", "Red lentil dal") })
	tell(100, person("Ana"), { what: "createdCollection", names: ["Weeknight favourites"] })
}
