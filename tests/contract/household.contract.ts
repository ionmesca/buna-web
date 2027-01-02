// Household and Settings against the local backend, as the seeded lane's owner (the claimed
// instance owner, owner of its household): reads parse at the edge, preference writes land and are
// put back, an invite link is minted and revoked, a token is shown once and revoked, and setup
// status answers booleans only. A member who joins by invite link (a throwaway account on the local
// lane) is refused setup status, then removed. Leaves the household as it found it.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { createRunner, type Runner } from "@/actions"
import { registry } from "@/app/catalog"
import { api, type BackendClient, connectClient } from "@/backend"
import { householdDocSchema } from "@/backend/schemas/household"
import { invitesSchema, membersSchema } from "@/backend/schemas/household-people"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import { createScreenContext } from "@/context"
import { readHousehold } from "@/domains/household"
import { contractSkipReason, LOCAL_CLOUD, LOCAL_SITE, signIn } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`household contract skipped: ${skip}`)

const ORIGIN = "http://localhost:5173"

async function jwtFor(email: string, password: string): Promise<string> {
	const response = await fetch(`${LOCAL_SITE}/api/auth/sign-in/email`, {
		method: "POST",
		headers: { "content-type": "application/json", origin: ORIGIN },
		body: JSON.stringify({ email, password }),
	})
	if (!response.ok) throw new Error(`local sign-in returned ${response.status}`)
	const jwt = response.headers
		.getSetCookie()
		.map((cookie) => cookie.match(/^better-auth\.convex_jwt=([^;]+)/)?.[1])
		.find(Boolean)
	if (!jwt) throw new Error("local sign-in returned no Convex JWT cookie")
	return jwt
}

/** The anonymous `/join` call: a password account made from an invite link, on the local lane. */
async function joinByLink(inviteToken: string, email: string, password: string) {
	const response = await fetch(`${LOCAL_CLOUD}/api/action`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			path: "selfHost:acceptInviteWithPassword",
			args: { inviteToken, email, password, name: "Chris" },
			format: "json",
		}),
	})
	const body = (await response.json()) as {
		status: string
		value?: { ok: boolean; code?: string }
		errorMessage?: string
	}
	if (body.status !== "success" || !body.value?.ok)
		throw new Error(`join by link failed: ${body.value?.code ?? body.errorMessage ?? body.status}`)
}

describe.skipIf(skip !== null)("household and settings on the local backend", () => {
	let client: BackendClient
	let runner: Runner
	const run = (name: string, input: unknown = {}) =>
		runner.run(name, input, { source: "test", operationId: `contract-${name}-${Date.now()}` })

	beforeAll(async () => {
		const jwt = await signIn()
		client = connectClient(LOCAL_CLOUD, async () => jwt)
		// Dialog actions answer yes here: the contract is the write, not the question.
		// As if Settings › Household were on screen: invite_member runs where its list is.
		const screen = createScreenContext()
		screen.publish("settings", { phase: "orient", value: { section: "household" } })
		runner = createRunner({ registry, client, screen, confirm: async () => true })
	})
	afterAll(() => client?.close())

	const household = async () =>
		readHousehold(
			await client.query(api.households.getHousehold, {}),
			await client.query(api.householdMembers.listHouseholdsForUser, {}),
		)

	test("the signed-in owner reads their household, and owns it", async () => {
		const mine = await household()
		expect(mine).toMatchObject({ isOwner: true })
		expect(mine?.name.length).toBeGreaterThan(0)
	})

	test("servings and time limits land and are put back", async () => {
		const before = householdDocSchema.parse(await client.query(api.households.getHousehold, {}))
		if (!before) throw new Error("no household")
		const servings = before.defaultServings === 5 ? 4 : 5
		expect(
			await run("update_household", {
				defaultServings: servings,
				schedule: { weeknightMaxMinutes: 35 },
			}),
		).toMatchObject({ ok: true })
		const after = householdDocSchema.parse(await client.query(api.households.getHousehold, {}))
		expect(after?.defaultServings).toBe(servings)
		expect(after?.schedule?.weeknightMaxMinutes).toBe(35)
		expect(after?.schedule).not.toHaveProperty("dinnerTime")
		await run("update_household", {
			defaultServings: before.defaultServings ?? 2,
			schedule: { weeknightMaxMinutes: before.schedule?.weeknightMaxMinutes ?? 30 },
		})
	})

	test("the household's units switch and switch back", async () => {
		const before = (await household())?.measurementSystem ?? "metric"
		const other = before === "metric" ? "us" : "metric"
		expect(await run("set_measurement_system", { measurementSystem: other })).toMatchObject({
			ok: true,
		})
		expect((await household())?.measurementSystem).toBe(other)
		await run("set_measurement_system", { measurementSystem: before })
	})

	test("an invite link is minted for /join and can be revoked", async () => {
		const created = await run("invite_member")
		if (!created.ok) throw new Error(created.message)
		const token = new URL(
			(created.data as { inviteUrl: string }).inviteUrl,
			"http://localhost:5173",
		).searchParams.get("token")
		const mine = await household()
		const pending = async () =>
			invitesSchema
				.parse(
					await client.query(api.householdInvites.listHouseholdInvites, {
						householdId: mine?.id ?? "",
						status: "pending",
					}),
				)
				.map((row) => row.token)
		expect(await pending()).toContain(token)
		expect(await run("revoke_invite", { token })).toMatchObject({ ok: true })
		expect(await pending()).not.toContain(token)
	})

	test("a token's value comes back once and never in the list; revoke removes it", async () => {
		const label = `Contract ${Date.now()}`
		const mine = await household()
		const created = await run("create_token", { householdId: mine?.id, label, access: "readonly" })
		if (!created.ok) throw new Error(created.message)
		const { token, tokenId } = created.data as { token: string; tokenId: string }
		const raw = await client.query(api.bearerAuth.listMyConnectionTokens, {})
		expect(JSON.stringify(raw)).not.toContain(token)
		expect(connectedTokensSchema.parse(raw).map((row) => row.label)).toContain(label)
		expect(await run("revoke_token", { tokenId })).toMatchObject({ ok: true })
		const left = connectedTokensSchema.parse(
			await client.query(api.bearerAuth.listMyConnectionTokens, {}),
		)
		expect(left.map((row) => row.id)).not.toContain(tokenId)
	})

	test("the instance owner's setup status is booleans only", async () => {
		const instance = await client.query(api.selfHost.instanceStatus, {})
		expect(instance).toMatchObject({ claimed: true, isInstanceOwner: true })
		const setup = await client.query(api.selfHost.setupStatus, {})
		expect(setup.ok).toBe(true)
		for (const value of Object.values(setup)) expect(typeof value).toBe("boolean")
	})

	test("a member who joined by link is refused setup status and does not own this Buna", async () => {
		const created = await run("invite_member")
		if (!created.ok) throw new Error(created.message)
		const inviteToken =
			new URL((created.data as { inviteUrl: string }).inviteUrl, ORIGIN).searchParams.get(
				"token",
			) ?? ""
		const mine = await household()
		const listMembers = async () =>
			membersSchema.parse(
				await client.query(api.householdMembers.listHouseholdMembers, {
					householdId: mine?.id ?? "",
				}),
			)
		const before = new Set((await listMembers()).map((row) => row.userId))
		// A throwaway account on the local lane only; the password never leaves this test.
		const email = `member-${crypto.randomUUID().slice(0, 8)}@example.test`
		const password = crypto.randomUUID()
		await joinByLink(inviteToken, email, password)
		const joined = (await listMembers()).find((row) => !before.has(row.userId))
		expect(joined).toBeDefined()
		const jwt = await jwtFor(email, password)
		const member = connectClient(LOCAL_CLOUD, async () => jwt)
		try {
			expect(await member.query(api.selfHost.setupStatus, {})).toEqual({
				ok: false,
				code: "forbidden",
			})
			expect(await member.query(api.selfHost.instanceStatus, {})).toMatchObject({
				isInstanceOwner: false,
			})
		} finally {
			await member.close()
			expect(
				await run("remove_member", { householdId: mine?.id, userId: joined?.userId }),
			).toMatchObject({ ok: true })
		}
		expect((await listMembers()).map((row) => row.userId)).not.toContain(joined?.userId)
	})
})
