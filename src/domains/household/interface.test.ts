// The household interface's expected behaviour, on the backend's real shapes.
import { expect, test } from "vitest"
import { readHousehold, setupDone } from "./index"

const doc = {
	householdId: "households_1",
	name: "Ana's Kitchen",
	defaultServings: 3,
	measurementSystem: "metric",
	schedule: { weeknightMaxMinutes: 30 },
	members: [],
	modes: [],
	stores: [],
	createdAt: 1,
	updatedAt: 2,
}
const memberships = [
	{
		userId: "users_2",
		householdId: "households_1",
		name: "Ana's Kitchen",
		role: "owner",
		isDefault: true,
	},
	{
		userId: "users_2",
		householdId: "households_9",
		name: "Lindqvist Table",
		role: "member",
		isDefault: false,
	},
]

test("reads the household with the signed-in member's ownership", () => {
	expect(readHousehold(doc, memberships)).toEqual({
		id: "households_1",
		name: "Ana's Kitchen",
		servings: 3,
		measurementSystem: "metric",
		isOwner: true,
	})
})

test("a member of the household is not its owner", () => {
	const asMember = memberships.map((row) => ({ ...row, role: "member" }))
	expect(readHousehold(doc, asMember)?.isOwner).toBe(false)
})

test("a household that never chose servings or units reads the fallbacks", () => {
	const bare = { householdId: "households_1", name: "Ana's Kitchen", members: [] }
	expect(readHousehold(bare, memberships)).toMatchObject({
		servings: 2,
		measurementSystem: "metric",
	})
})

test("no household reads as null", () => {
	expect(readHousehold(null, [])).toBeNull()
})

test("setup is done once every key is set and someone was invited", () => {
	expect(
		setupDone({
			agentKeySet: true,
			emailKeySet: true,
			voiceKeySet: true,
			webSearchKeySet: true,
			invitesSent: true,
		}),
	).toBe(true)
})
