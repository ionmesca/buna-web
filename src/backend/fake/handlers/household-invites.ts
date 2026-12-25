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
	"householdInvites:createInvite": (
		ctx: FakeContext,
		args: { householdId: string; role: string },
	) => {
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
