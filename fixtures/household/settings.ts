// The household's settings side, for tests, stories and the demo: who is signed in, the claimed
// self-host instance, cooking time limits, invites (one pending link, one addressed to Chris from
// another household, one expired), a connected-app token, and an instance's key flags.
// Builds on seedHousehold; fictional people and the reserved example domain only.
import type { FakeDb } from "../../src/backend/fake"
import type { MemberKey, SeededHousehold } from "./index"

const DAY = 24 * 3_600_000

export interface SettingsSeedOptions {
	/** Who the fake treats as signed in. Default Ana (household owner and instance owner). */
	signedInAs?: MemberKey
	/** Who claimed the instance; null leaves it unclaimed. Default Ana. */
	claimedBy?: MemberKey | null
	edition?: "self_host" | "cloud"
	/** Which server keys the instance has (status booleans only). Default none. */
	keys?: { agent?: boolean; voice?: boolean; email?: boolean; webSearch?: boolean }
	now?: number
}

export interface SeededSettings {
	otherHouseholdId: string
	pendingInviteToken: string
	/** Noor's, got ready by an agent and waiting for an owner's tap. */
	preparedInviteId: string
	offerToken: string
	tokenId: string
}

export function seedSettings(
	db: FakeDb,
	seeded: SeededHousehold,
	options: SettingsSeedOptions = {},
): SeededSettings {
	const now = options.now ?? Date.now()
	const { householdId, userIds } = seeded
	db.insert("fakeSession", { userId: userIds[options.signedInAs ?? "ana"] })
	db.insert("instance", { edition: options.edition ?? "self_host" })
	const claimedBy = options.claimedBy === undefined ? "ana" : options.claimedBy
	if (claimedBy)
		db.insert("instanceClaim", {
			state: "claimed",
			claimedBy: userIds[claimedBy],
		})
	const keys = options.keys ?? {}
	db.insert("instanceEnv", {
		agentKeySet: keys.agent === true,
		voiceKeySet: keys.voice === true,
		emailKeySet: keys.email === true,
		webSearchKeySet: keys.webSearch === true,
	})
	db.patch(householdId, { schedule: { weeknightMaxMinutes: 30, weekendMaxMinutes: 90 } })

	const pendingInviteToken = "invite_pending_51820c77"
	db.insert("householdInvites", {
		token: pendingInviteToken,
		householdId,
		invitedBy: userIds.ana,
		role: "member",
		status: "pending",
		expiresAt: now + 6 * DAY + 3_600_000,
		createdAt: now - DAY,
	})
	db.insert("householdInvites", {
		token: "invite_expired_0a1b2c3d",
		householdId,
		invitedBy: userIds.ana,
		role: "member",
		status: "pending",
		expiresAt: now - DAY,
		createdAt: now - 8 * DAY,
	})

	const preparedInviteId = db.insert("preparedInvites", {
		householdId,
		name: "Noor",
		preparedByUserId: userIds.ana,
		preparedBy: "Claude",
		createdAt: now - 60_000,
	})

	// Another household (Lindqvist Table) that invited Chris by email: an offer for him.
	const otherHouseholdId = db.insert("households", { name: "Lindqvist Table", defaultServings: 4 })
	const sam = db.insert("users", { name: "Sam", email: "sam@example.com" })
	db.insert("householdMembers", { householdId: otherHouseholdId, userId: sam, role: "owner" })
	const offerToken = "invite_offer_9d8e7f6a"
	db.insert("householdInvites", {
		token: offerToken,
		householdId: otherHouseholdId,
		invitedBy: sam,
		inviteeEmail: "chris@example.com",
		role: "member",
		status: "pending",
		expiresAt: now + 6 * DAY,
		createdAt: now - 2 * 3_600_000,
	})

	const tokenId = db.insert("bearerTokens", {
		userId: userIds.ana,
		householdId,
		label: "Kitchen display",
		tokenClass: "readonly",
		tokenPrefix: "buna_ro_7Hq2",
		createdAt: now - 12 * DAY,
		lastUsedAt: now - 3 * 3_600_000,
	})
	return { otherHouseholdId, pendingInviteToken, preparedInviteId, offerToken, tokenId }
}
