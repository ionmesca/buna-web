// One Buna, one household. The app's rules don't split recipes, plans or lists by household, so being
// in the household is what gives access to them. The demo rules also give every new account a
// household of its own; here that would leave someone who was removed, or who left, in "a household"
// and so still inside. These versions of the rules keep a single household per install.
import type { FakeDb, FakeDoc } from "../../../src/backend/fake/db"
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import { callerId, householdHandlers } from "../../../src/backend/fake/handlers/household"
import { sessionHandlers } from "../../../src/backend/fake/handlers/session"
import { settingsHandlers } from "../../../src/backend/fake/handlers/settings"
import type { FakeContext, FakeHandlers } from "../../../src/backend/fake/live-queries"
import { liveKeys, revokeKeys } from "./agentKeys"
import { PUBLIC, WITHOUT_HOUSEHOLD } from "./policy"

const oldest = (rows: FakeDoc[]) =>
	[...rows].sort((a, b) => Number(a._creationTime) - Number(b._creationTime))[0]

/** The install's household: the first one made, by the first claim. */
export const theHousehold = (db: FakeDb): FakeDoc | undefined => oldest(db.all("households"))

const members = (db: FakeDb, householdId: string) =>
	db.all("householdMembers").filter((row) => row.householdId === householdId)

/** Whether this person is in the install's household, and so may read and change what it holds. */
export function inHousehold(db: FakeDb, userId: string): boolean {
	const home = theHousehold(db)
	return home !== undefined && members(db, home._id).some((row) => row.userId === userId)
}

/** An owner of the household who still has an account; undefined when there is none to act for it. */
export function currentOwner(db: FakeDb): string | undefined {
	const home = theHousehold(db)
	if (!home) return undefined
	const owners = members(db, home._id).filter(
		(row) => row.role === "owner" && db.get(String(row.userId)),
	)
	return owners.length > 0 ? String(oldest(owners).userId) : undefined
}

/** Kills open invite links: all of them, or the ones `by` made. */
function revokeInvites(db: FakeDb, by?: string) {
	for (const row of db.all("householdInvites"))
		if (row.status === "pending" && (by === undefined || row.invitedBy === by))
			db.patch(row._id, { status: "revoked" })
}

/** Why this caller may not call this rule; undefined when they may. */
export function refusalFor(db: FakeDb, name: string, userId: string | undefined) {
	if (PUBLIC.has(name)) return undefined
	if (!userId) return { code: "unauthorized", message: "Sign in to this Buna first." }
	if (WITHOUT_HOUSEHOLD.has(name) || inHousehold(db, userId)) return undefined
	return { code: "forbidden", message: "You're not in this Buna's household." }
}

/** Runs a demo rule that makes an account, then drops the household it made for that account alone. */
function withoutOwnHousehold(name: string, claims: boolean) {
	return (ctx: FakeContext, args: unknown) => {
		const home = theHousehold(ctx.db)
		const before = new Set(ctx.db.all("households").map((row) => row._id))
		const result = sessionHandlers[name](ctx, args as never)
		if (!home) return result
		for (const made of ctx.db.all("households").filter((row) => !before.has(row._id))) {
			for (const row of members(ctx.db, made._id)) {
				ctx.db.delete(row._id)
				// A new owner, after the last one deleted their account, takes over the household.
				if (claims)
					ctx.db.insert("householdMembers", {
						householdId: home._id,
						userId: row.userId,
						role: "owner",
						isDefault: true,
					})
			}
			ctx.db.delete(made._id)
		}
		return result
	}
}

const claim = withoutOwnHousehold("selfHost:claimOwner", true)

/** A repeat of a claim whose account is gone since is not that claim landing. */
function claimOwner(ctx: FakeContext, args: unknown) {
	const row = ctx.db.all("instanceClaim")[0]
	if (row?.state === "claimed" && !ctx.db.get(String(row.claimedBy)))
		return { ok: false, code: "claim_taken", message: "This claim link was used already." }
	return claim(ctx, args)
}

/** Removing someone also kills their agents' keys, and the open invite links they may have made or kept. */
function removeMember(ctx: FakeContext, args: { householdId: string; userId: string }) {
	if (args.userId === callerId(ctx.db))
		throw fakeDomainError("conflict", "Leave the household instead of removing yourself.")
	const result = householdHandlers["householdMembers:removeHouseholdMember"](ctx, args as never)
	revokeInvites(ctx.db)
	revokeKeys(ctx.db, args.userId, ctx.now())
	return result
}

function leave(ctx: FakeContext, args: unknown) {
	const me = callerId(ctx.db)
	const result = householdHandlers["householdMembers:leaveHousehold"](ctx, args as never)
	if (me) {
		revokeInvites(ctx.db, me)
		revokeKeys(ctx.db, me, ctx.now())
	}
	return result
}

/** Deleting an account; when that was the only owner, the longest-standing member takes over. */
function deleteAccount(ctx: FakeContext, args: unknown) {
	const me = callerId(ctx.db)
	const result = settingsHandlers["users:deleteAccount"](ctx, args as never)
	if (me) {
		revokeInvites(ctx.db, me)
		for (const key of ctx.db.all("bearerTokens")) if (key.userId === me) ctx.db.delete(key._id)
	}
	const home = theHousehold(ctx.db)
	const left = home ? members(ctx.db, home._id) : []
	const next = oldest(left)
	if (next && !left.some((row) => row.role === "owner")) ctx.db.patch(next._id, { role: "owner" })
	return result
}

/** The setup card's answers, with whether the owner's own agent has connected with a key. */
function setupStatus(ctx: FakeContext, args: unknown) {
	const status = sessionHandlers["selfHost:setupStatus"](ctx, args as never) as { ok: boolean }
	if (!status.ok) return status
	const me = callerId(ctx.db)
	// A key that only reads is a display's: an agent that helps with the plan has full access.
	const connected = liveKeys(ctx.db).some(
		(row) => row.userId === me && row.lastUsedAt && row.tokenClass === "full",
	)
	return { ...status, ownAgentConnected: connected }
}

export const homeHandlers: FakeHandlers = {
	"selfHost:setupStatus": setupStatus,
	"selfHost:claimOwner": claimOwner,
	"householdMembers:removeHouseholdMember": removeMember,
	"householdMembers:leaveHousehold": leave,
	"selfHost:acceptInviteWithPassword": withoutOwnHousehold(
		"selfHost:acceptInviteWithPassword",
		false,
	),
	"users:deleteAccount": deleteAccount,
	"users:ensureMyHousehold": () => {
		throw fakeDomainError("forbidden", "Ask this Buna's owner for an invite link to join.")
	},
}
