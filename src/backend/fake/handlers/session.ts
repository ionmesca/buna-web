// Fake Session functions: the owner claim, password invites, invite details and acceptance, the
// signed-in person's households, and the zero-household self-heal. Same answers and codes as
// convex/selfHost.ts, householdInvites.ts, householdMembers.ts and users.ts, minus the leases (a
// fake action runs in one step, so a claim is never left half way unless a test seeds it so).
//
// The fake is a single-viewer world: the row in `viewer` is the person the backend sees as signed
// in. Auth is a separate seam (fakeAuth); tests and fixtures set the viewer (fixtures/household/session.ts).

import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"

type Coded = { ok: true; [key: string]: unknown } | { ok: false; code: string; message: string }

const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

const first = (ctx: FakeContext, table: string): FakeDoc | undefined => ctx.db.all(table)[0]
const viewerId = (ctx: FakeContext) => first(ctx, "viewer")?.userId as string | undefined
const edition = (ctx: FakeContext) =>
	(first(ctx, "instance")?.edition as "self_host" | "cloud" | undefined) ?? "self_host"
const userByEmail = (ctx: FakeContext, email: string) =>
	ctx.db.all("users").find((user) => String(user.email).toLowerCase() === email)
const fail = (code: string, message = code): Coded => ({ ok: false, code, message })

function checkSignUp(args: { email: string; password: string; name: string }) {
	const email = args.email.trim().toLowerCase()
	if (!EMAIL_SHAPE.test(email)) return { error: "Enter a valid email address." }
	const name = args.name.trim()
	if (!name || name.length > 80) return { error: "Enter your name." }
	if (args.password.length < 8) return { error: "Use at least 8 characters for your password." }
	return { email, name }
}

/** Better Auth's sign-up plus the backend's onCreate trigger: an account with its personal household. */
function makeAccount(ctx: FakeContext, input: { email: string; name: string; password: string }) {
	const userId = ctx.db.insert("users", {
		name: input.name,
		email: input.email,
		emailUnverified: true,
	})
	ctx.db.insert("authAccounts", { userId, email: input.email, password: input.password })
	const householdId = ctx.db.insert("households", {
		name: `${input.name}'s household`,
		isPersonal: true,
	})
	ctx.db.insert("householdMembers", { householdId, userId, role: "owner", isDefault: true })
	return userId
}

function membershipsOf(ctx: FakeContext, userId: string) {
	return ctx.db.all("householdMembers").filter((row) => row.userId === userId)
}

/** Joins `userId` to `householdId` and makes it their default household. */
function join(ctx: FakeContext, userId: string, householdId: string, role: string) {
	for (const row of membershipsOf(ctx, userId)) ctx.db.patch(row._id, { isDefault: false })
	ctx.db.insert("householdMembers", { householdId, userId, role, isDefault: true })
}

function inviteStatus(ctx: FakeContext, invite: FakeDoc) {
	if (invite.status === "pending" && Number(invite.expiresAt) <= ctx.now()) return "expired"
	return String(invite.status)
}

const inviteByToken = (ctx: FakeContext, token: string) =>
	ctx.db.all("householdInvites").find((invite) => invite.token === token)

type ClaimArgs = { token: string; email: string; password: string; name: string; attemptId: string }

function claimOwner(ctx: FakeContext, args: ClaimArgs): Coded {
	const input = checkSignUp(args)
	if ("error" in input) return fail("invalid_input", input.error)
	const claim = first(ctx, "instanceClaim")
	const sameAttempt = claim?.attemptId === args.attemptId && claim?.emailNorm === input.email
	if (claim?.state === "claimed")
		return sameAttempt && claim.token === args.token.trim()
			? { ok: true, claimed: true }
			: fail("claim_taken")
	if (!claim || claim.token !== args.token.trim()) return fail("claim_invalid")
	if (Number(claim.expiresAt) <= ctx.now()) return fail("claim_expired")
	if (claim.state === "reserved" && !sameAttempt && Number(claim.reservedUntil) > ctx.now())
		return fail("claim_in_progress")
	if (userByEmail(ctx, input.email)) return fail("claim_email_in_use")
	const userId = makeAccount(ctx, { ...input, password: args.password })
	ctx.db.patch(claim._id, {
		state: "claimed",
		claimedBy: userId,
		attemptId: args.attemptId,
		emailNorm: input.email,
	})
	return { ok: true, claimed: true }
}

type JoinArgs = {
	inviteToken: string
	email: string
	password: string
	name: string
	attemptId?: string
}

/**
 * Like the backend, a resubmit after the join landed answers `invite_used` (the account exists;
 * the person signs in), so retrying never makes a second account.
 */
function acceptInviteWithPassword(ctx: FakeContext, args: JoinArgs): Coded {
	if (edition(ctx) !== "self_host") return fail("password_invites_disabled")
	const input = checkSignUp(args)
	if ("error" in input) return fail("invalid_input", input.error)
	const invite = inviteByToken(ctx, args.inviteToken.trim())
	if (!invite) return fail("invite_invalid")
	const status = inviteStatus(ctx, invite)
	if (status !== "pending") return fail(`invite_${status === "accepted" ? "used" : status}`)
	const invitee = typeof invite.inviteeEmail === "string" ? invite.inviteeEmail.toLowerCase() : ""
	if (invitee && invitee !== input.email) return fail("invite_email_mismatch")
	if (userByEmail(ctx, input.email)) return fail("email_in_use")
	const userId = makeAccount(ctx, { ...input, password: args.password })
	join(ctx, userId, String(invite.householdId), String(invite.role))
	ctx.db.patch(invite._id, { status: "accepted", acceptedBy: userId })
	return { ok: true, householdId: invite.householdId }
}

function acceptInvite(ctx: FakeContext, args: { token: string }) {
	const userId = viewerId(ctx)
	if (!userId) throw fakeDomainError("unauthorized", "Authentication required")
	const invite = inviteByToken(ctx, args.token)
	if (!invite) throw fakeDomainError("not_found", "Invite not found")
	const status = inviteStatus(ctx, invite)
	if (status === "expired") throw fakeDomainError("gone", "Invite expired. Ask for a new one.")
	if (status === "revoked") throw fakeDomainError("gone", "Invite revoked. Ask for a new one.")
	const householdId = String(invite.householdId)
	const member = membershipsOf(ctx, userId).some((row) => row.householdId === householdId)
	if (status === "accepted" && !member) throw fakeDomainError("gone", "Invite already accepted.")
	const email = String(ctx.db.get(userId)?.email ?? "").toLowerCase()
	const invitee = typeof invite.inviteeEmail === "string" ? invite.inviteeEmail.toLowerCase() : ""
	if (invitee && invitee !== email)
		throw fakeDomainError("forbidden", "This invite is restricted to a different email address.")
	if (!member) join(ctx, userId, householdId, String(invite.role))
	ctx.db.patch(invite._id, { status: "accepted", acceptedBy: userId })
	return {
		householdId,
		membershipCreated: !member,
		alreadyMember: member,
		inviteStatus: "accepted",
	}
}

export const sessionHandlers: FakeHandlers = {
	"selfHost:instanceStatus": (ctx: FakeContext) => {
		const claim = first(ctx, "instanceClaim")
		const claimed = claim?.state === "claimed"
		const viewer = viewerId(ctx)
		return {
			claimed,
			isInstanceOwner: Boolean(claimed && viewer && claim?.claimedBy === viewer),
			edition: edition(ctx),
		}
	},
	"selfHost:claimOwner": claimOwner,
	"selfHost:acceptInviteWithPassword": acceptInviteWithPassword,
	"householdInvites:acceptInvite": acceptInvite,
	"householdInvites:getInviteDetails": (ctx: FakeContext, args: { token: string }) => {
		const invite = inviteByToken(ctx, args.token)
		if (!invite) return null
		const household = ctx.db.get(String(invite.householdId))
		const inviter = ctx.db.get(String(invite.invitedBy))
		return {
			token: invite.token,
			householdId: invite.householdId,
			householdName: String(household?.name ?? invite.householdId),
			inviterName: String(inviter?.name ?? "New Member"),
			inviteeEmail: invite.inviteeEmail ?? null,
			role: invite.role,
			status: inviteStatus(ctx, invite),
			expiresAt: invite.expiresAt,
			acceptedAt: null,
		}
	},
	"householdMembers:listHouseholdsForUser": (ctx: FakeContext) => {
		const userId = viewerId(ctx)
		if (!userId) return []
		return membershipsOf(ctx, userId).map((row) => ({
			userId,
			householdId: row.householdId,
			name: String(ctx.db.get(String(row.householdId))?.name ?? row.householdId),
			role: row.role,
			isDefault: Boolean(row.isDefault),
		}))
	},
	"users:getCurrentUser": (ctx: FakeContext) => {
		const userId = viewerId(ctx)
		const user = userId ? ctx.db.get(userId) : null
		return user ? { _id: user._id, name: user.name ?? null, email: user.email ?? null } : null
	},
	"users:ensureMyHousehold": (ctx: FakeContext) => {
		const userId = viewerId(ctx)
		if (!userId) throw fakeDomainError("unauthorized", "Authentication required")
		if (membershipsOf(ctx, userId).length > 0) return null
		const name = String(ctx.db.get(userId)?.name ?? "My")
		const householdId = ctx.db.insert("households", {
			name: `${name}'s household`,
			isPersonal: true,
		})
		ctx.db.insert("householdMembers", { householdId, userId, role: "owner", isDefault: true })
		return null
	},
	"agent/onboarding:getState": (ctx: FakeContext) => ({
		isFirstSession:
			ctx.db.all("mealSlots").length === 0 && ctx.db.all("agentChatMessages").length === 0,
		quickSet: first(ctx, "agentOnboardingProfiles") ?? null,
	}),
}
