// Household and Settings against the local backend, as the signed-in test account (the claimed
// instance owner, owner of its household): reads parse at the edge, preference writes land and are
// put back, an invite link is minted and revoked, a token is shown once and revoked, and setup
// status answers booleans only. With a member account exported too, setup status refuses them.
// Leaves the household as it found it.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { createRunner, type Runner } from "@/actions"
import { registry } from "@/app/catalog"
import { api, type BackendClient, connectClient } from "@/backend"
import { householdDocSchema, invitesSchema } from "@/backend/schemas/household"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import { createScreenContext } from "@/context"
import { readHousehold } from "@/domains/household"
import { contractSkipReason, LOCAL_CLOUD, LOCAL_SITE } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`household contract skipped: ${skip}`)

async function jwtFor(email: string, password: string): Promise<string> {
	const response = await fetch(`${LOCAL_SITE}/api/auth/sign-in/email`, {
		method: "POST",
		headers: { "content-type": "application/json", origin: "http://localhost:5173" },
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

describe.skipIf(skip !== null)("household and settings on the local backend", () => {
	let client: BackendClient
	let runner: Runner
	const run = (name: string, input: unknown = {}) =>
		runner.run(name, input, { source: "test", operationId: `contract-${name}-${Date.now()}` })

	beforeAll(async () => {
		const jwt = await jwtFor(
			process.env.BUNA_CONTRACT_EMAIL ?? "",
			process.env.BUNA_CONTRACT_PASSWORD ?? "",
		)
		client = connectClient(LOCAL_CLOUD, async () => jwt)
		// Dialog actions answer yes here: the contract is the write, not the question.
		runner = createRunner({
			registry,
			client,
			screen: createScreenContext(),
			confirm: async () => true,
		})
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
		const created = await run("create_token", { label, access: "readonly" })
		if (!created.ok) throw new Error(created.message)
		const { token, tokenId } = created.data as { token: string; tokenId: string }
		const raw = await client.query(api.bearerAuth.listMyTokens, {})
		expect(JSON.stringify(raw)).not.toContain(token)
		expect(connectedTokensSchema.parse(raw).map((row) => row.label)).toContain(label)
		expect(await run("revoke_token", { tokenId })).toMatchObject({ ok: true })
		const left = connectedTokensSchema.parse(await client.query(api.bearerAuth.listMyTokens, {}))
		expect(left.map((row) => row.id)).not.toContain(tokenId)
	})

	test("the instance owner's setup status is booleans only", async () => {
		const instance = await client.query(api.selfHost.instanceStatus, {})
		expect(instance).toMatchObject({ claimed: true, isInstanceOwner: true })
		const setup = await client.query(api.selfHost.setupStatus, {})
		expect(setup.ok).toBe(true)
		for (const value of Object.values(setup)) expect(typeof value).toBe("boolean")
	})

	const memberEmail = process.env.BUNA_CONTRACT_MEMBER_EMAIL
	const memberPassword = process.env.BUNA_CONTRACT_MEMBER_PASSWORD
	test.skipIf(!memberEmail || !memberPassword)(
		"a member who is not the instance owner is refused setup status",
		async () => {
			const jwt = await jwtFor(memberEmail ?? "", memberPassword ?? "")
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
			}
		},
	)
})
