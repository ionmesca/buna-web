// One household per install: who is in it, and what becomes of it when people join, leave, are
// removed or delete their account.
import { expect, it } from "vitest"
import { createFakeDb } from "../../../src/backend/fake/db"
import { fakeHandlers } from "../../../src/backend/fake/handlers"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { liveKeys } from "./agentKeys"
import { currentOwner, homeHandlers, inHousehold, refusalFor, theHousehold } from "./home"
import { PUBLIC, WITHOUT_HOUSEHOLD } from "./policy"

function install() {
	let clock = 1_000
	const now = () => ++clock
	const ctx: FakeContext = { db: createFakeDb(now), now }
	ctx.db.insert("instance", { edition: "self_host" })
	return ctx
}

const as = (ctx: FakeContext, userId: string) => {
	for (const row of ctx.db.all("fakeSession")) ctx.db.delete(row._id)
	ctx.db.insert("fakeSession", { userId })
}

const run = (ctx: FakeContext, name: string, args: unknown = {}) =>
	({ ...fakeHandlers, ...homeHandlers })[name](ctx, args as never)

const userId = (ctx: FakeContext, email: string) =>
	String(ctx.db.all("users").find((row) => row.email === email)?._id)

function claim(ctx: FakeContext, name: string) {
	for (const row of ctx.db.all("instanceClaim")) ctx.db.delete(row._id)
	ctx.db.insert("instanceClaim", { token: "claim", state: "open", expiresAt: 1e12 })
	const email = `${name.toLowerCase()}@example.com`
	const input = { token: "claim", email, name, password: "********", attemptId: name }
	expect(run(ctx, "selfHost:claimOwner", input)).toMatchObject({ ok: true })
	return userId(ctx, email)
}

function invite(ctx: FakeContext, owner: string, role: string) {
	as(ctx, owner)
	const args = { householdId: theHousehold(ctx.db)?._id, role }
	return (run(ctx, "householdInvites:createInvite", args) as { token: string }).token
}

function join(ctx: FakeContext, owner: string, name: string, role = "member") {
	const token = invite(ctx, owner, role)
	const email = `${name.toLowerCase()}@example.com`
	const input = { inviteToken: token, email, name, password: "********" }
	expect(run(ctx, "selfHost:acceptInviteWithPassword", input)).toMatchObject({ ok: true })
	return userId(ctx, email)
}

it("a person who joins is in the one household, and has no other", () => {
	const ctx = install()
	const ana = claim(ctx, "Ana")
	const bo = join(ctx, ana, "Bo")
	expect(ctx.db.all("households")).toHaveLength(1)
	expect(ctx.db.all("householdMembers")).toHaveLength(2)
	expect([inHousehold(ctx.db, ana), inHousehold(ctx.db, bo)]).toEqual([true, true])
	as(ctx, bo)
	expect(run(ctx, "householdMembers:getMyDefaultHousehold")).toBe(theHousehold(ctx.db)?._id)
})

it("a person who is removed is out, and can't make a household to get back in", () => {
	const ctx = install()
	const ana = claim(ctx, "Ana")
	const bo = join(ctx, ana, "Bo")
	as(ctx, ana)
	for (const userId of [ana, bo]) ctx.db.insert("bearerTokens", { userId, label: "Codex" })
	const householdId = theHousehold(ctx.db)?._id
	run(ctx, "householdMembers:removeHouseholdMember", { householdId, userId: bo })
	expect(inHousehold(ctx.db, bo)).toBe(false)
	expect(liveKeys(ctx.db).map((row) => row.userId)).toEqual([ana])
	// Every rule the app has, but for the few that let them join again or go.
	const open = Object.keys(fakeHandlers).filter((name) => !refusalFor(ctx.db, name, bo))
	expect(new Set(open)).toEqual(new Set([...PUBLIC, ...WITHOUT_HOUSEHOLD]))
	expect(refusalFor(ctx.db, "recipes:list", ana)).toBeUndefined()
	expect(refusalFor(ctx.db, "recipes:list", undefined)).toMatchObject({ code: "unauthorized" })
	as(ctx, bo)
	expect(run(ctx, "householdMembers:getMyDefaultHousehold")).toBeNull()
	expect(() => run(ctx, "users:ensureMyHousehold")).toThrow(/invite link/)
})

it("being in some other household doesn't count", () => {
	const ctx = install()
	const ana = claim(ctx, "Ana")
	const other = ctx.db.insert("households", { name: "Another" })
	ctx.db.insert("householdMembers", { householdId: other, userId: "users_9", role: "owner" })
	expect([inHousehold(ctx.db, ana), inHousehold(ctx.db, "users_9")]).toEqual([true, false])
})

it("when the only owner deletes their account, the longest-standing member takes over", () => {
	const ctx = install()
	const ana = claim(ctx, "Ana")
	const bo = join(ctx, ana, "Bo")
	join(ctx, ana, "Cy")
	as(ctx, ana)
	run(ctx, "users:deleteAccount")
	const owners = ctx.db.all("householdMembers").filter((row) => row.role === "owner")
	expect(owners.map((row) => row.userId)).toEqual([bo])
})

it("a new claim after the owner left takes over the same household", () => {
	const ctx = install()
	const ana = claim(ctx, "Ana")
	const home = theHousehold(ctx.db)?._id
	as(ctx, ana)
	run(ctx, "users:deleteAccount")
	const dee = claim(ctx, "Dee")
	expect(ctx.db.all("households").map((row) => row._id)).toEqual([home])
	expect(inHousehold(ctx.db, dee)).toBe(true)
	expect(ctx.db.all("householdMembers")).toMatchObject([{ userId: dee, role: "owner" }])
})

it("open invite links die when someone is removed, and theirs when they leave", () => {
	const ctx = install()
	const ana = claim(ctx, "Ana")
	const householdId = theHousehold(ctx.db)?._id
	const bo = join(ctx, ana, "Bo", "owner")
	const kept = invite(ctx, bo, "owner")
	as(ctx, ana)
	run(ctx, "householdMembers:removeHouseholdMember", { householdId, userId: bo })
	as(ctx, bo)
	expect(() => run(ctx, "householdInvites:acceptInvite", { token: kept })).toThrow(/revoked/)

	const cy = join(ctx, ana, "Cy", "owner")
	const theirs = invite(ctx, cy, "owner")
	const hers = invite(ctx, ana, "member")
	as(ctx, cy)
	run(ctx, "householdMembers:leaveHousehold", { householdId })
	const status = (token: string) =>
		ctx.db.all("householdInvites").find((row) => row.token === token)?.status
	expect([status(theirs), status(hers)]).toEqual(["revoked", "pending"])
})

it("the household keeps an owner, whoever claimed it", () => {
	const ctx = install()
	expect(currentOwner(ctx.db)).toBeUndefined()
	const ana = claim(ctx, "Ana")
	const householdId = theHousehold(ctx.db)?._id
	const bo = join(ctx, ana, "Bo")
	as(ctx, ana)
	expect(() =>
		run(ctx, "householdMembers:removeHouseholdMember", { householdId, userId: ana }),
	).toThrow(/Leave/)
	run(ctx, "householdMembers:leaveHousehold", { householdId })
	expect(currentOwner(ctx.db)).toBe(bo)
	as(ctx, bo)
	run(ctx, "users:deleteAccount")
	expect(currentOwner(ctx.db)).toBeUndefined()
})

it("repeating a claim whose account is gone doesn't count as claimed", () => {
	const ctx = install()
	const ana = claim(ctx, "Ana")
	as(ctx, ana)
	run(ctx, "users:deleteAccount")
	const again = { token: "claim", email: "ana@example.com", name: "Ana", password: "********" }
	expect(run(ctx, "selfHost:claimOwner", { ...again, attemptId: "Ana" })).toMatchObject({
		ok: false,
		code: "claim_taken",
	})
})
