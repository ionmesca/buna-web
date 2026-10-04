// Test-local stand-ins for the functions Settings reads but S1 owns in the fake backend
// (docs/owners.md: `users:getCurrentUser`, `selfHost:*`, `householdInvites:acceptInvite`). They
// follow S1's fake conventions (the `fakeSession` row, `instanceClaim.claimedBy`, `instance.edition`,
// `invitedBy`), so a world seeded for them reads the same once S1's fakes are in the registry.
// `selfHost:setupStatus` has no S1 fake yet; this one reads the key flags from an `instanceEnv` row.
// Tests pass them with `createFakeBackend({ handlers: settingsWorldHandlers })`. Never registered.
import type { FakeContext, FakeDoc, FakeHandlers } from "../../src/backend/fake"
import { fakeDomainError, fakeHandlers } from "../../src/backend/fake"

const first = (ctx: FakeContext, table: string): FakeDoc | undefined => ctx.db.all(table)[0]
const callerOf = (ctx: FakeContext) => first(ctx, "fakeSession")?.userId as string | undefined

function isInstanceOwner(ctx: FakeContext): boolean {
	const claim = first(ctx, "instanceClaim")
	const viewer = callerOf(ctx)
	return Boolean(claim?.state === "claimed" && viewer && claim.claimedBy === viewer)
}

function acceptInvite(ctx: FakeContext, args: { token: string }) {
	const userId = callerOf(ctx)
	if (!userId) throw fakeDomainError("unauthorized", "Authentication required")
	const invite = ctx.db.all("householdInvites").find((row) => row.token === args.token)
	if (!invite) throw fakeDomainError("not_found", "Invite not found")
	const expired = invite.status === "pending" && Number(invite.expiresAt) <= ctx.now()
	if (expired || invite.status === "revoked")
		throw fakeDomainError("gone", "Invite expired. Ask for a new one.")
	const householdId = String(invite.householdId)
	const mine = ctx.db.all("householdMembers").filter((row) => row.userId === userId)
	for (const row of mine) ctx.db.patch(row._id, { isDefault: false })
	if (!mine.some((row) => row.householdId === householdId))
		ctx.db.insert("householdMembers", { householdId, userId, role: invite.role, isDefault: true })
	ctx.db.patch(invite._id, { status: "accepted", acceptedBy: userId })
	return { householdId, membershipCreated: true, alreadyMember: false, inviteStatus: "accepted" }
}

export const sessionStandIns: FakeHandlers = {
	"users:getCurrentUser": (ctx: FakeContext) => {
		const userId = callerOf(ctx)
		const user = userId ? ctx.db.get(userId) : null
		return user ? { _id: user._id, name: user.name ?? null, email: user.email ?? null } : null
	},
	"selfHost:instanceStatus": (ctx: FakeContext) => ({
		claimed: first(ctx, "instanceClaim")?.state === "claimed",
		isInstanceOwner: isInstanceOwner(ctx),
		edition: first(ctx, "instance")?.edition === "cloud" ? "cloud" : "self_host",
	}),
	"selfHost:setupStatus": (ctx: FakeContext) => {
		if (!isInstanceOwner(ctx)) return { ok: false, code: "forbidden" }
		const env: Partial<FakeDoc> = first(ctx, "instanceEnv") ?? {}
		const me = callerOf(ctx)
		return {
			ok: true,
			claimed: true,
			agentKeySet: env.agentKeySet === true,
			voiceKeySet: env.voiceKeySet === true,
			emailKeySet: env.emailKeySet === true,
			webSearchKeySet: env.webSearchKeySet === true,
			invitesSent: ctx.db.all("householdInvites").some((row) => row.invitedBy === me),
		}
	},
	"householdInvites:acceptInvite": acceptInvite,
}

/** The registry's fakes plus the stand-ins: what Settings tests and shots run on. */
export const settingsWorldHandlers: FakeHandlers = { ...fakeHandlers, ...sessionStandIns }
