// Session's part of the fictional world: an install's claim, invites to Ana's Kitchen, who the fake
// backend sees as signed in (the `fakeSession` row), fake auth over the accounts the fake backend
// made, and test-local fakes for the reads Session uses but other packages own (docs/owners.md).
// Test values only (reserved example domain), never a real account.
import type { AuthPort } from "../../src/backend/auth"
import type { FakeContext, FakeDb, FakeHandlers } from "../../src/backend/fake"
import { createFakeAuth, type FakeAuthUser } from "../../src/backend/fake/fakeAuth"
import { HOUSEHOLD, type SeededHousehold } from "./index"

export const CLAIM_TOKEN = "claim-token-for-tests"
export const INVITE_TOKEN = "invite-token-for-tests"
/** The password every fixture account signs in with. */
export const FIXTURE_PASSWORD = "fixture password"
const DAY = 24 * 60 * 60 * 1000

/** An install with no owner yet and a live claim link (or `state`/`expiresAt` as given). */
export function seedClaim(
	db: FakeDb,
	options: {
		now: number
		edition?: "self_host" | "cloud"
		state?: "open" | "reserved"
		expiresAt?: number
	},
): void {
	db.insert("instance", { edition: options.edition ?? "self_host" })
	db.insert("instanceClaim", {
		state: options.state ?? "open",
		token: CLAIM_TOKEN,
		expiresAt: options.expiresAt ?? options.now + DAY,
		...(options.state === "reserved"
			? {
					attemptId: "someone-else",
					emailNorm: "other@example.com",
					reservedUntil: options.now + DAY,
				}
			: {}),
	})
}

/**
 * An install Ana already claimed (the demo's and Settings' world), with the provider keys given in
 * `keys` set on the deployment (the `instanceEnv` row `selfHost:setupStatus` reads).
 */
export function seedClaimedInstance(
	db: FakeDb,
	household: SeededHousehold,
	options: {
		now: number
		keys?: Partial<
			Record<"agentKeySet" | "voiceKeySet" | "emailKeySet" | "webSearchKeySet", boolean>
		>
	},
): void {
	db.insert("instance", { edition: "self_host" })
	db.insert("instanceClaim", {
		state: "claimed",
		token: CLAIM_TOKEN,
		expiresAt: options.now + DAY,
		claimedBy: household.userIds.ana,
		emailNorm: "ana@example.com",
	})
	db.insert("instanceEnv", { ...options.keys })
}

/** An invite to Ana's Kitchen from Ana. */
export function seedInvite(
	db: FakeDb,
	household: SeededHousehold,
	options: {
		now: number
		token?: string
		inviteeEmail?: string
		status?: "pending" | "accepted" | "revoked"
		expiresAt?: number
	},
): string {
	return db.insert("householdInvites", {
		token: options.token ?? INVITE_TOKEN,
		householdId: household.householdId,
		invitedBy: household.userIds.ana,
		inviteeEmail: options.inviteeEmail ?? null,
		role: "member",
		status: options.status ?? "pending",
		expiresAt: options.expiresAt ?? options.now + 7 * DAY,
	})
}

/** Fixture members get sign-in accounts with FIXTURE_PASSWORD. */
export function seedAccounts(db: FakeDb, household: SeededHousehold): void {
	for (const member of HOUSEHOLD.members)
		db.insert("authAccounts", {
			userId: household.userIds[member.key],
			email: member.email,
			password: FIXTURE_PASSWORD,
		})
}

/**
 * Makes `userId` the person the fake backend sees as signed in. Null clears it, and the fake's
 * convention falls back to the first owner on record (nobody, on an unclaimed install).
 */
export function setViewer(db: FakeDb, userId: string | null): void {
	for (const row of db.all("fakeSession")) db.delete(row._id)
	if (userId) db.insert("fakeSession", { userId })
}

function callerOf(ctx: FakeContext): string | undefined {
	const session = ctx.db.all("fakeSession")[0]?.userId
	if (typeof session === "string") return session
	const owner = ctx.db.all("householdMembers").find((row) => row.role === "owner")?.userId
	return typeof owner === "string" ? owner : undefined
}

/**
 * Test-local fakes for reads S10 (`householdMembers:*`, `householdInvites:getInviteDetails`) and S2
 * (`agent/onboarding:getState`) own, shaped as the backend answers. Session's tests spread them over
 * `fakeHandlers`; the app's fake backend never registers them from here.
 */
export const sessionReadFakes: FakeHandlers = {
	"householdMembers:listHouseholdsForUser": (ctx: FakeContext) => {
		const userId = callerOf(ctx)
		if (!userId) return []
		return ctx.db
			.all("householdMembers")
			.filter((row) => row.userId === userId)
			.map((row) => ({
				userId,
				householdId: row.householdId,
				name: String(ctx.db.get(String(row.householdId))?.name ?? row.householdId),
				role: row.role,
				isDefault: Boolean(row.isDefault),
			}))
	},
	"householdInvites:getInviteDetails": (ctx: FakeContext, args: { token: string }) => {
		const invite = ctx.db.all("householdInvites").find((row) => row.token === args.token)
		if (!invite) return null
		const expired = invite.status === "pending" && Number(invite.expiresAt) <= ctx.now()
		return {
			token: invite.token,
			householdId: invite.householdId,
			householdName: String(ctx.db.get(String(invite.householdId))?.name ?? invite.householdId),
			inviterName: String(ctx.db.get(String(invite.invitedBy))?.name ?? "New Member"),
			inviteeEmail: invite.inviteeEmail ?? null,
			role: invite.role,
			status: expired ? "expired" : invite.status,
			expiresAt: invite.expiresAt,
			acceptedAt: null,
		}
	},
	"agent/onboarding:getState": (ctx: FakeContext) => ({
		isFirstSession:
			ctx.db.all("mealSlots").length === 0 && ctx.db.all("agentChatMessages").length === 0,
		quickSet: ctx.db.all("agentOnboardingProfiles")[0] ?? null,
	}),
}

/**
 * Fake auth whose accounts are the fake backend's `authAccounts` rows, read at sign-in time (so an
 * account the fake claim just made can sign in), and which moves the fake backend's viewer with it.
 */
export function fakeAuthOver(db: FakeDb): AuthPort {
	const accounts = {
		find: (match: (user: FakeAuthUser) => boolean) =>
			db
				.all("authAccounts")
				.map((row) => ({
					email: String(row.email),
					password: String(row.password),
					name: String(db.get(String(row.userId))?.name ?? ""),
				}))
				.find(match),
	} as unknown as FakeAuthUser[]
	const auth = createFakeAuth({ users: accounts })
	auth.subscribe(() => {
		const session = auth.getSnapshot()
		const email = session.status === "signedIn" ? session.user.email : null
		const row = email
			? db.all("authAccounts").find((account) => account.email === email)
			: undefined
		setViewer(db, row ? String(row.userId) : null)
	})
	return auth
}
