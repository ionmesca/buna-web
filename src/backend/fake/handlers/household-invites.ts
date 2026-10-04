// Fake invites and the self-host instance (householdInvites.ts, selfHost.ts): owner-only invite
// lists and writes, offers addressed to the signed-in person's email, and the instance claim with
// its owner-only setup status (booleans only). Owner: S10.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId, membershipIn, requireOwner, setDefault, userName } from "./household"

const INVITE_TTL_MS = 7 * 24 * 3_600_000

const inviteStatus = (invite: FakeDoc, now: number) =>
	invite.status === "pending" && (invite.expiresAt as number) <= now ? "expired" : invite.status

function acceptInvite(ctx: FakeContext, args: { token: string }) {
	const invite = ctx.db.all("householdInvites").find((row) => row.token === args.token)
	if (!invite) throw fakeDomainError("not_found", "Invite not found")
	const status = inviteStatus(invite, ctx.now())
	if (status === "expired") throw fakeDomainError("gone", "Invite expired. Ask for a new one.")
	if (status === "revoked") throw fakeDomainError("gone", "This invite was revoked.")
	if (status === "accepted") throw fakeDomainError("conflict", "Invite already accepted.")
	const me = callerId(ctx.db)
	if (!me) throw fakeDomainError("unauthenticated", "Sign in first.")
	const householdId = String(invite.householdId)
	if (!membershipIn(ctx.db, householdId, me))
		ctx.db.insert("householdMembers", {
			householdId,
			userId: me,
			role: invite.role,
			joinedAt: ctx.now(),
		})
	setDefault(ctx.db, me, householdId)
	ctx.db.patch(invite._id, { status: "accepted", acceptedByUserId: me, acceptedAt: ctx.now() })
	return { householdId, membershipCreated: true, alreadyMember: false, defaultChanged: true }
}

function setupStatus(ctx: FakeContext) {
	const claim = ctx.db.all("instanceClaim")[0]
	const me = callerId(ctx.db)
	if (!claim || !me || claim.claimedByUserId !== me) return { ok: false, code: "forbidden" }
	const env: Partial<FakeDoc> = ctx.db.all("instanceEnv")[0] ?? {}
	return {
		ok: true,
		claimed: true,
		agentKeySet: env.agentKeySet === true,
		voiceKeySet: env.voiceKeySet === true,
		emailKeySet: env.emailKeySet === true,
		webSearchKeySet: env.webSearchKeySet === true,
		invitesSent: ctx.db.all("householdInvites").some((row) => row.invitedByUserId === me),
	}
}

export const householdInviteHandlers: FakeHandlers = {
	"householdInvites:listHouseholdInvites": (
		ctx: FakeContext,
		args: { householdId: string; status?: string },
	) => {
		requireOwner(ctx.db, args.householdId)
		return ctx.db
			.all("householdInvites")
			.filter((row) => row.householdId === args.householdId)
			.map((row): FakeDoc => ({ ...row, status: inviteStatus(row, ctx.now()) }))
			.filter((row) => (args.status ? row.status === args.status : true))
			.sort((a, b) => (b.createdAt as number) - (a.createdAt as number))
			.map((row) => ({
				token: row.token,
				inviteeEmail: row.inviteeEmail,
				role: row.role,
				status: row.status,
				expiresAt: row.expiresAt,
				createdAt: row.createdAt,
			}))
	},
	"householdInvites:listMyInviteOffers": (ctx: FakeContext) => {
		const me = callerId(ctx.db)
		const email = me ? ctx.db.get(me)?.email : undefined
		if (!me || typeof email !== "string") return []
		return ctx.db
			.all("householdInvites")
			.filter(
				(row) =>
					row.inviteeEmail === email &&
					inviteStatus(row, ctx.now()) === "pending" &&
					!membershipIn(ctx.db, String(row.householdId), me),
			)
			.sort((a, b) => (b.createdAt as number) - (a.createdAt as number))
			.map((row) => ({
				token: row.token,
				householdId: row.householdId,
				householdName: ctx.db.get(String(row.householdId))?.name ?? row.householdId,
				inviterName: userName(ctx.db, row.invitedByUserId),
				role: row.role,
				expiresAt: row.expiresAt,
				createdAt: row.createdAt,
			}))
	},
	"householdInvites:createInvite": (
		ctx: FakeContext,
		args: { householdId: string; role: string },
	) => {
		requireOwner(ctx.db, args.householdId)
		const expiresAt = ctx.now() + INVITE_TTL_MS
		const id = ctx.db.insert("householdInvites", {
			householdId: args.householdId,
			invitedByUserId: callerId(ctx.db),
			role: args.role,
			status: "pending",
			expiresAt,
			createdAt: ctx.now(),
		})
		const token = `invite_${id}_8f2a9c1e`
		ctx.db.patch(id, { token })
		return { token, expiresAt, reused: false }
	},
	"householdInvites:revokeInvite": (ctx: FakeContext, args: { token: string }) => {
		const invite = ctx.db.all("householdInvites").find((row) => row.token === args.token)
		if (!invite) throw fakeDomainError("not_found", "Invite not found")
		requireOwner(ctx.db, String(invite.householdId))
		const status = inviteStatus(invite, ctx.now())
		if (status === "expired") throw fakeDomainError("gone", "Invite expired. Ask for a new one.")
		if (status === "accepted") throw fakeDomainError("conflict", "Invite already accepted.")
		ctx.db.patch(invite._id, { status: "revoked" })
		return { revoked: true, householdId: invite.householdId, token: invite.token }
	},
	"householdInvites:acceptInvite": acceptInvite,
	"selfHost:instanceStatus": (ctx: FakeContext) => {
		const claim = ctx.db.all("instanceClaim")[0]
		const claimed = claim?.state === "claimed"
		return {
			claimed,
			isInstanceOwner: claimed && claim?.claimedByUserId === callerId(ctx.db),
			edition: claim?.edition === "cloud" ? "cloud" : "self_host",
		}
	},
	"selfHost:setupStatus": setupStatus,
}
