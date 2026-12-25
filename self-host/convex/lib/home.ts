// One Buna, one household. The app's rules don't split recipes, plans or lists by household, so being
// in the household is what gives access to them. The demo rules also give every new account a
// household of its own; here that would leave someone who was removed, or who left, in "a household"
// and so still inside. These versions of the rules keep a single household per install.
import type { FakeDb, FakeDoc } from "../../../src/backend/fake/db"
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import { sessionHandlers } from "../../../src/backend/fake/handlers/session"
import { settingsHandlers } from "../../../src/backend/fake/handlers/settings"
import type { FakeContext, FakeHandlers } from "../../../src/backend/fake/live-queries"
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

/** Deleting an account; when that was the only owner, the longest-standing member takes over. */
function deleteAccount(ctx: FakeContext, args: unknown) {
	const result = settingsHandlers["users:deleteAccount"](ctx, args as never)
	const home = theHousehold(ctx.db)
	const left = home ? members(ctx.db, home._id) : []
	const next = oldest(left)
	if (next && !left.some((row) => row.role === "owner")) ctx.db.patch(next._id, { role: "owner" })
	return result
}

export const homeHandlers: FakeHandlers = {
	"selfHost:claimOwner": withoutOwnHousehold("selfHost:claimOwner", true),
	"selfHost:acceptInviteWithPassword": withoutOwnHousehold(
		"selfHost:acceptInviteWithPassword",
		false,
	),
	"users:deleteAccount": deleteAccount,
	"users:ensureMyHousehold": () => {
		throw fakeDomainError("forbidden", "Ask this Buna's owner for an invite link to join.")
	},
}
