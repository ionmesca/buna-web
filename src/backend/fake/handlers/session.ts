// Fake Session functions (docs/owners.md: `selfHost:*`, `users:getCurrentUser`,
// `householdInvites:acceptInvite`, and the zero-household self-heal `users:ensureMyHousehold`): the
// owner claim, password invites, invite acceptance, the current person. Same answers and codes as
// convex/selfHost.ts, householdInvites.ts and users.ts, minus the leases (a fake action runs in one
// step, so a claim is never left half way unless a test seeds it so).
//
// Who is asking is S10's `callerId` (the fake's one convention): the `fakeSession` row's
// userId, else the first owner on record. Auth is a separate seam (fakeAuth); tests move the caller
// with fixtures/household/session.ts.

import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId, membersHere } from "./household"

type Coded = { ok: true; [key: string]: unknown } | { ok: false; code: string; message: string }

const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

const first = (ctx: FakeContext, table: string): FakeDoc | undefined => ctx.db.all(table)[0]
const viewerId = (ctx: FakeContext): string | undefined => callerId(ctx.db) ?? undefined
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

function isInstanceOwner(ctx: FakeContext): boolean {
	const claim = first(ctx, "instanceClaim")
	const viewer = viewerId(ctx)
	return Boolean(claim?.state === "claimed" && viewer && claim.claimedBy === viewer)
}

/**
 * The instance owner's setup checklist. The backend reads which provider keys are set on the
 * deployment; the fake reads the same booleans from an `instanceEnv` row (absent: none set).
 */
function setupStatus(ctx: FakeContext) {
	if (!isInstanceOwner(ctx)) return { ok: false, code: "forbidden" }
	const env = first(ctx, "instanceEnv")
	const me = viewerId(ctx)
	return {
		ok: true,
		claimed: true,
		agentKeySet: env?.agentKeySet === true,
		voiceKeySet: env?.voiceKeySet === true,
		emailKeySet: env?.emailKeySet === true,
		webSearchKeySet: env?.webSearchKeySet === true,
		invitesSent: ctx.db.all("householdInvites").some((row) => row.invitedBy === me),
	}
}

export const sessionHandlers: FakeHandlers = {
	"selfHost:instanceStatus": (ctx: FakeContext) => {
		const claimed = first(ctx, "instanceClaim")?.state === "claimed"
		return { claimed, isInstanceOwner: isInstanceOwner(ctx), edition: edition(ctx) }
	},
	// A hosted Buna offers Google, Apple and email codes; a self-hosted one its password form. A
	// "signInOptions" row overrides either, for a deployment that turned some off.
	"signInOptions:get": (ctx: FakeContext) => {
		const hosted = edition(ctx) === "cloud"
		const row = first(ctx, "signInOptions")
		return {
			google: hosted,
			apple: hosted,
			emailCode: hosted,
			googleOneTapClientId: null,
			...(row ? { google: row.google, apple: row.apple, emailCode: row.emailCode } : {}),
		}
	},
	"selfHost:setupStatus": setupStatus,
	"selfHost:claimOwner": claimOwner,
	"selfHost:acceptInviteWithPassword": acceptInviteWithPassword,
	"householdInvites:acceptInvite": acceptInvite,
	"users:getCurrentUser": (ctx: FakeContext) => {
		const userId = viewerId(ctx)
		const user = userId ? ctx.db.get(userId) : null
		if (!user) return null
		return {
			_id: user._id,
			name: user.name ?? null,
			email: user.email ?? null,
			image: user.image ?? null,
			picture: membersHere(ctx.db).find((row) => row.userId === userId)?.picture ?? null,
		}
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
}
