// The one fictional household every test, story and seeded run uses (never a real family).
// Each domain adds its own seed beside this file (`fixtures/household/<domain>.ts`) and builds on
// `seedHousehold`. Emails use the reserved example domain.
import type { FakeDb } from "../../src/backend/fake"

export const HOUSEHOLD = {
	name: "Ana's Kitchen",
	measurementSystem: "metric",
	servings: 3,
	members: [
		{ key: "ana", name: "Ana", email: "ana@example.com", role: "owner" },
		{ key: "chris", name: "Chris", email: "chris@example.com", role: "member" },
		{ key: "mia", name: "Mia", email: "mia@example.com", role: "member" },
	],
} as const

export type MemberKey = (typeof HOUSEHOLD.members)[number]["key"]

export interface SeededHousehold {
	householdId: string
	userIds: Record<MemberKey, string>
}

/** Inserts the household, its three people and their memberships. Ana is the owner. */
export function seedHousehold(db: FakeDb): SeededHousehold {
	const householdId = db.insert("households", {
		name: HOUSEHOLD.name,
		measurementSystem: HOUSEHOLD.measurementSystem,
		defaultServings: HOUSEHOLD.servings,
	})
	const userIds = {} as Record<MemberKey, string>
	for (const member of HOUSEHOLD.members) {
		const userId = db.insert("users", { name: member.name, email: member.email })
		db.insert("householdMembers", { householdId, userId, role: member.role })
		userIds[member.key] = userId
	}
	return { householdId, userIds }
}
