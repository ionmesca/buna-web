// Session's actions against the LOCAL seeded backend (already claimed by the harness's owner):
// another claim is refused with our claim copy, a password invite joins its own household and makes
// it the default, a resubmit makes no second account, accepting a link invite to a household you
// are in changes nothing, an invite for another address is refused, and the zero-household self-heal is a no-op for someone with a household. Every
// account it makes is a throwaway on loopback, with a unique address on the reserved .test domain.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { type ActionResult, createRunner, type Runner } from "@/actions"
import { registry } from "@/app/catalog"
import { type AuthPort, api, connectClient } from "@/backend"
import { createScreenContext } from "@/context"
import { linkAuth } from "@/domains/session"
import {
	type ContractApp,
	contractApp,
	contractSkipReason,
	LOCAL_CLOUD,
	LOCAL_SITE,
} from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`session contract skipped: ${skip}`)

const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const PASSWORD = "local contract only"

/** The session handlers sign in after a claim or join; here that step is checked separately. */
const quietAuth: AuthPort = {
	getSnapshot: () => ({ status: "signedOut" }),
	subscribe: () => () => {},
	signInSocial: async () => ({ ok: true }),
	signInEmail: async () => ({ ok: true }),
	sendSignInCode: async () => ({ ok: true }),
	signInWithCode: async () => ({ ok: true }),
	signInWithGoogleToken: async () => ({ ok: true }),
	signOut: async () => ({ ok: true }),
	getToken: async () => null,
}

/** Signs a local throwaway account in and returns its Convex JWT (as _harness.ts does for the owner). */
async function jwtFor(email: string): Promise<string> {
	const response = await fetch(`${LOCAL_SITE}/api/auth/sign-in/email`, {
		method: "POST",
		headers: { "content-type": "application/json", origin: "http://localhost:5173" },
		body: JSON.stringify({ email, password: PASSWORD }),
	})
	if (!response.ok) throw new Error(`local sign-in returned ${response.status}`)
	const jwt = response.headers
		.getSetCookie()
		.map((cookie) => cookie.match(/^better-auth\.convex_jwt=([^;]+)/)?.[1])
		.find(Boolean)
	if (!jwt) throw new Error("local sign-in returned no Convex JWT cookie")
	return jwt
}

type Summary = { householdId: string; isDefault: boolean }

describe.skipIf(skip !== null)("session on the local backend", () => {
	let owner: ContractApp
	let anonymous: Runner
	let ownerHousehold: string
	let unlink: () => void
	const anonymousClient = connectClient(LOCAL_CLOUD)

	beforeAll(async () => {
		owner = await contractApp()
		anonymous = createRunner({ registry, client: anonymousClient, screen: createScreenContext() })
		unlink = linkAuth(quietAuth)
		const mine = (await owner.client.query(
			api.householdMembers.listHouseholdsForUser,
			{},
		)) as Summary[]
		const home = mine.find((row) => row.isDefault) ?? mine[0]
		if (!home) throw new Error("the local test owner has no household")
		ownerHousehold = home.householdId
	})
	afterAll(async () => {
		unlink?.()
		await owner?.close()
		await anonymousClient.close()
	})

	const join = (email: string, inviteToken: string): Promise<ActionResult> =>
		anonymous.run(
			"join_household",
			{ inviteToken, name: "Sam", email, password: PASSWORD, attemptId: `join-${email}` },
			{ source: "test" },
		)

	test("the seeded install is claimed, and another claim gets our claim copy", async () => {
		expect(await anonymousClient.query(api.selfHost.instanceStatus, {})).toMatchObject({
			claimed: true,
			isInstanceOwner: false,
			edition: "self_host",
		})
		const result = await anonymous.run(
			"claim_owner",
			{
				token: `not-the-token-${suffix}`,
				name: "Sam",
				email: `claim-${suffix}@anas-kitchen.test`,
				password: PASSWORD,
				attemptId: `claim-${suffix}`,
			},
			{ source: "test" },
		)
		expect(result).toMatchObject({
			ok: false,
			code: "claim_taken",
			message: "This Buna was just claimed. If that was you, sign in.",
			outcome: "rejected",
		})
	})

	test("a password invite joins its household, as the default, and a resubmit makes nothing more", async () => {
		const email = `join-${suffix}@anas-kitchen.test`
		const invite = (await owner.client.mutation(api.householdInvites.createInvite, {
			householdId: ownerHousehold,
			inviteeEmail: email,
			role: "member",
		})) as { token: string }
		expect(await join(email, invite.token)).toMatchObject({
			ok: true,
			data: { householdId: ownerHousehold },
		})
		expect(await join(email, invite.token)).toMatchObject({ ok: false, code: "invite_used" })

		const member = connectClient(LOCAL_CLOUD, async () => jwtFor(email))
		try {
			const households = (await member.query(
				api.householdMembers.listHouseholdsForUser,
				{},
			)) as Summary[]
			expect(households.find((row) => row.isDefault)?.householdId).toBe(ownerHousehold)
		} finally {
			await member.close()
		}
	})

	test("accepting a link invite to your own household joins nothing twice", async () => {
		const invite = (await owner.client.mutation(api.householdInvites.createInvite, {
			householdId: ownerHousehold,
			role: "member",
		})) as { token: string }
		const before = await owner.client.query(api.householdMembers.listHouseholdsForUser, {})
		expect(
			await owner.runner.run("accept_invite", { token: invite.token }, { source: "test" }),
		).toMatchObject({ ok: true, data: { householdId: ownerHousehold } })
		expect(await owner.client.query(api.householdMembers.listHouseholdsForUser, {})).toEqual(before)
	})

	test("an invite addressed to someone else is refused with invite copy", async () => {
		const invite = (await owner.client.mutation(api.householdInvites.createInvite, {
			householdId: ownerHousehold,
			inviteeEmail: `someone-${suffix}@anas-kitchen.test`,
			role: "member",
		})) as { token: string }
		expect(
			await owner.runner.run("accept_invite", { token: invite.token }, { source: "test" }),
		).toMatchObject({
			ok: false,
			code: "forbidden",
			message: "This invite was sent to a different email address.",
		})
	})

	test("an unknown invite link gets invite copy", async () => {
		const result = await owner.runner.run(
			"accept_invite",
			{ token: `missing-${suffix}` },
			{ source: "test" },
		)
		expect(result).toMatchObject({
			ok: false,
			code: "not_found",
			message: "This invite link doesn't work. Ask for a new one.",
		})
	})

	test("start_fresh_household leaves a person with a household as they were", async () => {
		const before = await owner.client.query(api.householdMembers.listHouseholdsForUser, {})
		expect(await owner.runner.run("start_fresh_household", {}, { source: "test" })).toMatchObject({
			ok: true,
		})
		expect(await owner.client.query(api.householdMembers.listHouseholdsForUser, {})).toEqual(before)
	})
})
