// Fake household functions: the current household and its members, with the backend's owner
// checks and refusals (households.ts, householdMembers.ts). Invites are in household-invites.ts.
// The fake has no auth, so "who is asking" is the one fake convention (S1 shares it): the
// `fakeSession` row's userId (fixtures
// set it), else the first owner on record. Owner: S10 (docs/owners.md, fake backend table).
import type { FakeDb, FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { memberPictures } from "./member-pictures"

/** The signed-in person, by the fake's convention. */
export function callerId(db: FakeDb): string | null {
	const session = db.all("fakeSession")[0]
	if (typeof session?.userId === "string") return session.userId
	const owner = db.all("householdMembers").find((row) => row.role === "owner")
	return typeof owner?.userId === "string" ? owner.userId : null
}

const membershipsOf = (db: FakeDb, userId: string) =>
	db.all("householdMembers").filter((row) => row.userId === userId)

/** The caller's default membership: the one marked default, else the first. */
export function defaultMembership(db: FakeDb): FakeDoc | null {
	const me = callerId(db)
	if (!me) return null
	const mine = membershipsOf(db, me)
	return mine.find((row) => row.isDefault === true) ?? mine[0] ?? null
}

function requireHousehold(db: FakeDb): FakeDoc {
	const membership = defaultMembership(db)
	const household = membership ? db.get(String(membership.householdId)) : null
	if (!household) throw fakeDomainError("forbidden", "No household for this account.")
	return household
}

export function membershipIn(db: FakeDb, householdId: string, userId: string | null) {
	return db
		.all("householdMembers")
		.find((m) => m.householdId === householdId && m.userId === userId)
}

export function requireOwner(db: FakeDb, householdId: string) {
	const membership = membershipIn(db, householdId, callerId(db))
	if (!membership) throw fakeDomainError("forbidden", "Not a member of the requested household")
	if (membership.role !== "owner") throw fakeDomainError("forbidden", "Only owners can do that.")
	return membership
}

const sanitize = (doc: FakeDoc) => ({
	householdId: doc._id,
	name: doc.name,
	defaultServings: doc.defaultServings,
	displayLanguage: doc.displayLanguage,
	measurementSystem: doc.measurementSystem ?? "metric",
	schedule: doc.schedule ?? {},
	members: [],
	modes: [],
	stores: [],
	createdAt: doc._creationTime,
	updatedAt: doc.updatedAt ?? doc._creationTime,
})

/** Their name, else their email's first part, as the backend names a person. */
export const userName = (db: FakeDb, userId: unknown) => {
	const user = db.get(String(userId))
	const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")
	return text(user?.name) || text(user?.email).split("@")[0] || "New Member"
}

export function memberRows(db: FakeDb, householdId: string) {
	const members = db.all("householdMembers").filter((m) => m.householdId === householdId)
	const joinedAt = (m: FakeDoc) => (m.joinedAt as number | undefined) ?? m._creationTime
	const pictures = memberPictures(
		db,
		members.map((m) => ({
			userId: m.userId,
			name: userName(db, m.userId),
			joinedAt: joinedAt(m),
		})),
	)
	return members
		.map((m) => {
			const user = db.get(String(m.userId))
			return {
				userId: m.userId,
				householdId,
				displayName: (m.displayName as string | undefined) ?? userName(db, m.userId),
				name: user?.name ?? null,
				email: user?.email ?? null,
				image: user?.image ?? null,
				picture: pictures.get(m.userId) ?? null,
				role: m.role,
				isDefault: m.isDefault === true,
				joinedAt: joinedAt(m),
				inviteId: null,
			}
		})
		.sort(
			(a, b) =>
				Number(b.role === "owner") - Number(a.role === "owner") ||
				a.displayName.localeCompare(b.displayName),
		)
}

/** The members of the household the caller is in now. */
export function membersHere(db: FakeDb) {
	const here = defaultMembership(db)?.householdId
	return here ? memberRows(db, String(here)) : []
}

export function setDefault(db: FakeDb, userId: string, householdId: string) {
	for (const m of membershipsOf(db, userId))
		db.patch(m._id, { isDefault: m.householdId === householdId })
}

function patchHousehold(ctx: FakeContext, fields: Record<string, unknown>) {
	const household = requireHousehold(ctx.db)
	ctx.db.patch(household._id, { ...fields, updatedAt: ctx.now() })
	return ctx.db.get(household._id) as FakeDoc
}

function leaveHousehold(ctx: FakeContext, args: { householdId: string }) {
	const me = callerId(ctx.db)
	const mine = membershipIn(ctx.db, args.householdId, me)
	if (!mine || !me) throw fakeDomainError("not_found", "Household member not found")
	const members = ctx.db.all("householdMembers").filter((m) => m.householdId === args.householdId)
	if (members.length <= 1)
		throw fakeDomainError(
			"conflict",
			"You are the only member of this household. Delete the household instead.",
		)
	let promotedUserId: string | null = null
	const otherOwner = members.some((m) => m.role === "owner" && m.userId !== me)
	if (mine.role === "owner" && !otherOwner) {
		const next = members
			.filter((m) => m.userId !== me)
			.sort((a, b) => a._creationTime - b._creationTime)[0]
		if (next) {
			ctx.db.patch(next._id, { role: "owner" })
			promotedUserId = String(next.userId)
		}
	}
	ctx.db.delete(mine._id)
	const rest = membershipsOf(ctx.db, me)
	if (rest[0] && !rest.some((m) => m.isDefault === true))
		setDefault(ctx.db, me, String(rest[0].householdId))
	return { left: true, householdId: args.householdId, promotedUserId }
}

export const householdHandlers: FakeHandlers = {
	"households:getHousehold": (ctx: FakeContext) => sanitize(requireHousehold(ctx.db)),
	"households:upsertHousehold": (
		ctx: FakeContext,
		args: { name?: string; defaultServings?: number },
	) => {
		const fields = Object.fromEntries(
			Object.entries({ name: args.name, defaultServings: args.defaultServings }).filter(
				([, v]) => v !== undefined,
			),
		)
		return { created: false, household: sanitize(patchHousehold(ctx, fields)) }
	},
	"households:patchSchedule": (
		ctx: FakeContext,
		args: { weeknightMaxMinutes?: number; weekendMaxMinutes?: number; dinnerTime?: unknown },
	) => {
		if (args.dinnerTime !== undefined) throw new Error("The web never writes a dinner time")
		const current = (requireHousehold(ctx.db).schedule as Record<string, number> | undefined) ?? {}
		const schedule = { ...current }
		if (args.weeknightMaxMinutes !== undefined)
			schedule.weeknightMaxMinutes = args.weeknightMaxMinutes
		if (args.weekendMaxMinutes !== undefined) schedule.weekendMaxMinutes = args.weekendMaxMinutes
		const doc = patchHousehold(ctx, { schedule })
		return { success: true, householdId: doc._id, schedule }
	},
	"households:setMeasurementSystem": (ctx: FakeContext, args: { measurementSystem: string }) => {
		const doc = patchHousehold(ctx, { measurementSystem: args.measurementSystem })
		return { success: true, householdId: doc._id, measurementSystem: args.measurementSystem }
	},
	"households:reportTimeZone": (ctx: FakeContext, args: { timeZone: string }) => {
		const household = requireHousehold(ctx.db)
		if (household.timeZone !== args.timeZone)
			ctx.db.patch(household._id, { timeZone: args.timeZone })
		return null
	},
	"householdMembers:listHouseholdsForUser": (ctx: FakeContext) => {
		const me = callerId(ctx.db)
		if (!me) return []
		const fallback = defaultMembership(ctx.db)
		return membershipsOf(ctx.db, me).map((m) => ({
			userId: me,
			householdId: m.householdId,
			name: ctx.db.get(String(m.householdId))?.name ?? m.householdId,
			isPersonal: false,
			role: m.role,
			isDefault: m._id === fallback?._id,
			joinedAt: m._creationTime,
		}))
	},
	"householdMembers:setDefaultHousehold": (ctx: FakeContext, args: { householdId: string }) => {
		const me = callerId(ctx.db)
		const target = membershipIn(ctx.db, args.householdId, me)
		if (!me || !target)
			throw fakeDomainError("forbidden", "Not a member of the requested household")
		for (const row of membershipsOf(ctx.db, me))
			ctx.db.patch(row._id, { isDefault: row._id === target._id })
		return args.householdId
	},
	"householdMembers:getMyDefaultHousehold": (ctx: FakeContext) =>
		(defaultMembership(ctx.db)?.householdId as string | undefined) ?? null,
	"householdMembers:listHouseholdMembers": (ctx: FakeContext, args: { householdId: string }) => {
		if (!membershipIn(ctx.db, args.householdId, callerId(ctx.db)))
			throw fakeDomainError("forbidden", "Not a member of the requested household")
		return memberRows(ctx.db, args.householdId)
	},
	"householdMembers:transferOwnership": (
		ctx: FakeContext,
		args: { householdId: string; newOwnerUserId: string },
	) => {
		requireOwner(ctx.db, args.householdId)
		const target = membershipIn(ctx.db, args.householdId, args.newOwnerUserId)
		if (!target) throw fakeDomainError("not_found", "Household member not found")
		const promoted = target.role !== "owner"
		ctx.db.patch(target._id, { role: "owner" })
		return { promoted, demotedSelf: false, newOwnerUserId: args.newOwnerUserId }
	},
	"householdMembers:removeHouseholdMember": (
		ctx: FakeContext,
		args: { householdId: string; userId: string },
	) => {
		requireOwner(ctx.db, args.householdId)
		const target = membershipIn(ctx.db, args.householdId, args.userId)
		if (!target) throw fakeDomainError("not_found", "Household member not found")
		ctx.db.delete(target._id)
		return { removed: true, householdId: args.householdId, userId: args.userId }
	},
	"householdMembers:leaveHousehold": leaveHousehold,
}
