// Ana's Kitchen as a household that has used Buna for months, for looking at screens: the demo
// (src/backend/fake/demo.ts) and the stories. It is the shared seeds plus a dressing on top, and the
// shared seeds stay small because tests count their rows. Everything is placed around `at`.
import type { FakeDb } from "../../../src/backend/fake"
import type { SeededHousehold } from "../index"
import { seedLibrary } from "../library"
import { seedPlan } from "../plan"
import { seedShopping } from "../shopping"
import { seedDemoActivity } from "./activity"
import { seedDemoChat, seedDemoLentil } from "./chat"
import { dressCookbook, recipeCalled } from "./cookbook"
import { seedDemoImports } from "./imports"
import { dressKitchen } from "./kitchen"
import { personPhoto } from "./photos"

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** What Buna remembers, a photo of Ana, an open invite and a connected app: Settings with something in it. */
function seedPeople(db: FakeDb, { householdId, userIds }: SeededHousehold, now: number) {
	const docs = {
		safety: "- Mia: no peanuts",
		people: "- Ana: cooks most weeknights\n- Chris: weekends, likes it hot\n- Mia: no coriander",
		household: "- Three of us, four when Sam visits\n- Quick dinners from Monday to Thursday",
		now: "- Using up the freezer this month",
	}
	for (const [kind, content] of Object.entries(docs))
		db.insert("contextDocs", { householdId, kind, content, version: 2 })
	db.insert("contextDocProposals", {
		householdId,
		adds: ["- Chris: shellfish allergy"],
		status: "pending",
		createdAt: now - DAY,
	})
	db.patch(userIds.ana, { image: personPhoto("ana") })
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
	db.insert("preparedInvites", {
		householdId,
		name: "Rosa",
		preparedByUserId: userIds.ana,
		preparedBy: "Claude",
		createdAt: now,
	})
	// The agent whose dinners Activity tells of.
	db.insert("bearerTokens", {
		userId: userIds.ana,
		householdId,
		label: "Claude",
		tokenClass: "full",
		tokenPrefix: "buna_demo",
		createdAt: now - 30 * DAY,
		lastUsedAt: now - 2 * HOUR,
		provenHost: "claude.ai",
	})
	db.insert("bearerTokens", {
		userId: userIds.ana,
		householdId,
		label: "Kitchen display",
		tokenClass: "readonly",
		tokenPrefix: "buna_ro_demo",
		createdAt: now - 40 * DAY,
		lastUsedAt: now - 3 * HOUR,
	})
}

/** Puts a dinner on the suggested evening that Mia can't eat (it is in `seedPeople`'s notes), with two
 *  others offered for it. */
function seedClash(db: FakeDb, slotId: string) {
	const satay = recipeCalled(db, "Chicken satay skewers")._id
	const clash = { person: "Mia", allergy: "peanut", ingredient: "4 tbsp Peanut butter" }
	db.patch(slotId, {
		dishes: [{ dishId: "seedclash", recipeId: satay, allergyClashes: [clash] }],
		recipeId: satay,
		alternatives: ["Charred broccoli grain bowl", "Red lentil dal"].map((title, rank) => ({
			recipeId: recipeCalled(db, title)._id,
			rank,
		})),
	})
}

export function seedDemoHousehold(
	db: FakeDb,
	household: SeededHousehold,
	at: number,
	options: { everyImport?: boolean } = {},
) {
	const { householdId } = household
	// Meals sit on the local day ("en-CA" writes it as YYYY-MM-DD). Times are anchored to the hour, so a
	// reload reseeds the same ones and the room's New chat cut (kept across reloads,
	// docs/decisions/2026-10-04-s8-new-chat-cut.md) still covers the whole thread.
	const today = new Date(at).toLocaleDateString("en-CA")
	const now = Math.floor(at / HOUR) * HOUR
	const { listId } = seedShopping(db, household)
	seedLibrary(db, household, { imports: false })
	const { slots } = seedPlan(db, household, today)
	const lentil = seedDemoLentil(db, householdId, { now, today })
	dressCookbook(db, householdId, now)
	seedClash(db, slots.suggestedAhead)
	dressKitchen(db, householdId, listId)
	seedDemoImports(db, householdId, now, options.everyImport ?? false)
	seedPeople(db, household, now)
	seedDemoActivity(db, householdId, now, slots)
	seedDemoChat(db, { now, today }, { listId, lentil })
}
