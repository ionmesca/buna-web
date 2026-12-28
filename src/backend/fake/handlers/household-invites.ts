// Fake invites (householdInvites.ts): owner-only invite lists and writes, and offers addressed to
// the signed-in person's email. `acceptInvite` and `selfHost:*` are S1's fakes (docs/owners.md);
// Settings tests stand them in from fixtures/household/settings-fakes.ts. Owner: S10.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId, membershipIn, requireOwner, userName } from "./household"

const INVITE_TTL_MS = 7 * 24 * 3_600_000

const inviteStatus = (invite: FakeDoc, now: number) =>
	invite.status === "pending" && (invite.expiresAt as number) <= now ? "expired" : invite.status

function createInvite(ctx: FakeContext, args: { householdId: string; role: string }) {
	requireOwner(ctx.db, args.householdId)
	const expiresAt = ctx.now() + INVITE_TTL_MS
	const id = ctx.db.insert("householdInvites", {
		householdId: args.householdId,
		invitedBy: callerId(ctx.db),
		role: args.role,
		status: "pending",
		expiresAt,
		createdAt: ctx.now(),
	})
	const token = `invite_${id}_8f2a9c1e`
	ctx.db.patch(id, { token })
	return { token, expiresAt, reused: false }
}

function takePrepared(ctx: FakeContext, id: string): FakeDoc {
	const prepared = ctx.db.all("preparedInvites").find((row) => row._id === id)
	if (!prepared) throw fakeDomainError("not_found", "This invite is no longer waiting.")
	requireOwner(ctx.db, String(prepared.householdId))
	ctx.db.delete(id)
	return prepared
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
	/** Public: the page an invite link opens. Null for a token that names no invite. */
	"householdInvites:getInviteDetails": (ctx: FakeContext, args: { token: string }) => {
		const invite = ctx.db.all("householdInvites").find((row) => row.token === args.token)
		if (!invite) return null
		return {
			token: invite.token,
			householdId: invite.householdId,
			householdName: String(ctx.db.get(String(invite.householdId))?.name ?? invite.householdId),
			inviterName: userName(ctx.db, invite.invitedBy),
			inviteeEmail: invite.inviteeEmail ?? null,
			role: invite.role,
			status: inviteStatus(invite, ctx.now()),
			expiresAt: invite.expiresAt,
			acceptedAt: null,
		}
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
				inviterName: userName(ctx.db, row.invitedBy ?? row.invitedByUserId),
				role: row.role,
				expiresAt: row.expiresAt,
				createdAt: row.createdAt,
			}))
	},
	"householdInvites:createInvite": createInvite,
	"householdInvites:listPreparedInvites": (ctx: FakeContext, args: { householdId: string }) => {
		const reader = requireOwner(ctx.db, args.householdId)
		return ctx.db
			.all("preparedInvites")
			.filter((row) => row.householdId === args.householdId)
			.sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
			.map((row) => ({
				id: row._id,
				name: row.name,
				preparedBy: row.preparedBy,
				preparedFor:
					row.preparedByUserId === reader.userId
						? undefined
						: userName(ctx.db, row.preparedByUserId),
				createdAt: row.createdAt,
			}))
	},
	"householdInvites:confirmPreparedInvite": (ctx: FakeContext, args: { id: string }) => {
		const { householdId } = takePrepared(ctx, args.id)
		return createInvite(ctx, { householdId: String(householdId), role: "member" })
	},
	"householdInvites:dismissPreparedInvite": (ctx: FakeContext, args: { id: string }) => {
		if (ctx.db.get(args.id)) takePrepared(ctx, args.id)
		return { dismissed: true }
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
}
