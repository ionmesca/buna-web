// Ana's Kitchen as a household that has used Buna for months, for looking at screens: the demo
// (src/backend/fake/demo.ts) and the stories. It is the shared seeds plus a dressing on top, and the
// shared seeds stay small because tests count their rows. Everything is placed around `now`.
import type { FakeDb } from "../../../src/backend/fake"
import type { SeededHousehold } from "../index"
import { seedLibrary } from "../library"
import { seedPlan } from "../plan"
import { seedShopping } from "../shopping"
import { seedDemoChat, seedDemoLentil } from "./chat"
import { dressCookbook } from "./cookbook"
import { seedDemoImports } from "./imports"
import { dressKitchen } from "./kitchen"

const DAY = 86_400_000

/** What Buna remembers, an open invite and a connected app: Settings with something in it. */
function seedPeople(db: FakeDb, { householdId, userIds }: SeededHousehold, now: number) {
	const docs = {
		safety: "- Mia: no peanuts",
		people: "- Ana: cooks most weeknights\n- Chris: weekends, likes it hot\n- Mia: no coriander",
		household: "- Three of us, four when Sam visits\n- Quick dinners from Monday to Thursday",
		now: "- Using up the freezer this month",
	}
	for (const [kind, content] of Object.entries(docs))
		db.insert("contextDocs", { householdId, kind, content, version: 2 })
	db.patch(householdId, { schedule: { weeknightMaxMinutes: 30, weekendMaxMinutes: 90 } })
	db.insert("householdInvites", {
		token: "invite-demo-pending",
		householdId,
		invitedBy: userIds.ana,
		inviteeEmail: "sam@example.com",
		role: "member",
		status: "pending",
		createdAt: now - DAY,
		expiresAt: now + 6 * DAY,
	})
	db.insert("bearerTokens", {
		userId: userIds.ana,
		householdId,
		label: "Kitchen display",
		tokenClass: "readonly",
		tokenPrefix: "buna_ro_demo",
		createdAt: now - 40 * DAY,
		lastUsedAt: now - 3 * 3_600_000,
	})
}

export function seedDemoHousehold(
	db: FakeDb,
	household: SeededHousehold,
	now: number,
	options: { everyImport?: boolean } = {},
) {
	const { householdId } = household
	const { listId } = seedShopping(db, household)
	seedLibrary(db, household, { imports: false })
	// The Library's seed credits one change to someone outside the household; here it was Chris.
	for (const row of db.all("auditLog"))
		if (row.actor === "Leo") db.patch(row._id, { actor: "Chris" })
	// The Plan around the local day ("en-CA" formats a date as YYYY-MM-DD).
	seedPlan(db, household, new Date(now).toLocaleDateString("en-CA"))
	const lentil = seedDemoLentil(db, householdId, now)
	dressCookbook(db, householdId, now)
	dressKitchen(db, householdId, listId)
	seedDemoImports(db, householdId, now, options.everyImport ?? false)
	seedPeople(db, household, now)
	seedDemoChat(db, { now, listId, lentil })
}
