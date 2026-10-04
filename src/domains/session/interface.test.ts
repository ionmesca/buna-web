// Session's actions through the runner on the fake backend (ADR 0004): the owner claim signs the
// new owner in, refusals carry the copy the form shows, a resubmit never makes two accounts, a
// password invite joins only its own household, and the zero-household self-heal.
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { type AuthPort, api } from "@/backend"
import { createFakeBackend, type FakeBackend, fakeHandlers } from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import {
	CLAIM_TOKEN,
	FIXTURE_PASSWORD,
	fakeAuthOver,
	INVITE_TOKEN,
	seedAccounts,
	seedClaim,
	seedClaimedInstance,
	seedInvite,
	sessionReadFakes,
	setViewer,
} from "../../../fixtures/household/session"
import { linkAuth, sessionActions } from "./index"

const NOW = Date.UTC(2026, 9, 4, 8)
const OWNER = { name: "Ana", email: "ana@example.com", password: "a long password" }

let fake: FakeBackend
let auth: AuthPort
let unlink: () => void

function runner() {
	return createRunner({
		registry: createRegistry([...sessionActions]),
		client: fake.client,
		screen: createScreenContext(),
	})
}

const run = (name: string, input: unknown) => runner().run(name, input, { source: "pointer" })

beforeEach(() => {
	fake = createFakeBackend({ now: () => NOW, handlers: { ...fakeHandlers, ...sessionReadFakes } })
	auth = fakeAuthOver(fake.db)
	unlink = linkAuth(auth)
})

afterEach(() => unlink())

const signedInAs = () => {
	const session = auth.getSnapshot()
	return session.status === "signedIn" ? session.user.email : null
}

describe("claim_owner", () => {
	beforeEach(() => seedClaim(fake.db, { now: NOW }))

	test("claims the install and signs the new owner in", async () => {
		const result = await run("claim_owner", { token: CLAIM_TOKEN, attemptId: "a1", ...OWNER })
		expect(result).toMatchObject({ ok: true, data: { signedIn: true } })
		expect(signedInAs()).toBe("ana@example.com")
		expect(await fake.client.query(api.selfHost.instanceStatus, {})).toEqual({
			claimed: true,
			isInstanceOwner: true,
			edition: "self_host",
		})
	})

	test("the same attempt twice makes one account and answers the same", async () => {
		const input = { token: CLAIM_TOKEN, attemptId: "a1", ...OWNER }
		expect(await run("claim_owner", input)).toMatchObject({ ok: true })
		expect(await run("claim_owner", input)).toMatchObject({ ok: true })
		expect(fake.db.all("users").filter((user) => user.email === "ana@example.com")).toHaveLength(1)
	})

	test("a second claimer is told it was just claimed, and nothing is made for them", async () => {
		await run("claim_owner", { token: CLAIM_TOKEN, attemptId: "a1", ...OWNER })
		const second = await run("claim_owner", {
			token: CLAIM_TOKEN,
			attemptId: "b2",
			name: "Chris",
			email: "chris@example.com",
			password: "another long one",
		})
		expect(second).toMatchObject({
			ok: false,
			code: "claim_taken",
			message: "This Buna was just claimed. If that was you, sign in.",
			outcome: "rejected",
		})
		expect(fake.db.all("users").map((user) => user.email)).toEqual(["ana@example.com"])
	})

	test("a replaced or mistyped token gets the link copy", async () => {
		const result = await run("claim_owner", { token: "old-token", attemptId: "a1", ...OWNER })
		expect(result).toMatchObject({
			ok: false,
			code: "claim_invalid",
			message: "This claim link doesn't work. It may be copied wrong, or a newer link replaced it.",
		})
	})

	test("the backend's field message comes through for the form to place", async () => {
		const result = await run("claim_owner", {
			token: CLAIM_TOKEN,
			attemptId: "a1",
			...OWNER,
			email: "not-an-email",
		})
		expect(result).toMatchObject({
			ok: false,
			code: "invalid_input",
			message: "Enter a valid email address.",
		})
	})

	test("claimed, but sign-in failed: still a success, and the form knows to send them to sign in", async () => {
		unlink()
		const refusing: AuthPort = {
			...auth,
			signInEmail: async () => ({ ok: false, code: "unreachable", message: "x" }),
		}
		unlink = linkAuth(refusing)
		const result = await run("claim_owner", { token: CLAIM_TOKEN, attemptId: "a1", ...OWNER })
		expect(result).toMatchObject({ ok: true, data: { signedIn: false } })
	})
})

describe("sign_in and sign_out", () => {
	beforeEach(() => seedAccounts(fake.db, seedHousehold(fake.db)))

	test("signs in with the right password, whatever the email's case and spaces", async () => {
		const result = await run("sign_in", { email: " Ana@Example.com ", password: FIXTURE_PASSWORD })
		expect(result).toMatchObject({ ok: true })
		expect(signedInAs()).toBe("ana@example.com")
	})

	test("a wrong password is refused with copy and nothing changes", async () => {
		const result = await run("sign_in", { email: "ana@example.com", password: "wrong" })
		expect(result).toMatchObject({
			ok: false,
			code: "wrong_credentials",
			message: "That email and password don't match.",
		})
		expect(signedInAs()).toBeNull()
	})

	test("signs out", async () => {
		await run("sign_in", { email: "ana@example.com", password: FIXTURE_PASSWORD })
		expect(await run("sign_out", {})).toMatchObject({ ok: true })
		expect(signedInAs()).toBeNull()
	})

	test("without a linked auth, the action says so instead of throwing", async () => {
		unlink()
		expect(await run("sign_in", { email: "ana@example.com", password: "x" })).toMatchObject({
			ok: false,
			code: "auth_unavailable",
			outcome: "not_sent",
		})
	})
})

describe("join_household (signed out, password invite)", () => {
	let household: ReturnType<typeof seedHousehold>
	const MIA_NEW = { name: "Sam", email: "sam@example.com", password: "a long password" }

	beforeEach(() => {
		household = seedHousehold(fake.db)
		fake.db.insert("instance", { edition: "self_host" })
		seedInvite(fake.db, household, { now: NOW })
	})

	test("makes the account, joins that household as the default, and signs in", async () => {
		const result = await run("join_household", {
			inviteToken: INVITE_TOKEN,
			attemptId: "j1",
			...MIA_NEW,
		})
		expect(result).toMatchObject({ ok: true, data: { householdId: household.householdId } })
		expect(signedInAs()).toBe("sam@example.com")
		const households = (await fake.client.query(
			api.householdMembers.listHouseholdsForUser,
			{},
		)) as Array<{ householdId: string; isDefault: boolean }>
		expect(households.find((row) => row.isDefault)?.householdId).toBe(household.householdId)
	})

	test("joins only the presented invite's household, never another invite to the same address", async () => {
		const other = fake.db.insert("households", { name: "Another kitchen" })
		seedInvite(fake.db, household, { now: NOW, token: "other-invite", inviteeEmail: MIA_NEW.email })
		fake.db.patch(fake.db.all("householdInvites")[1]?._id ?? "", { householdId: other })
		await run("join_household", { inviteToken: INVITE_TOKEN, attemptId: "j1", ...MIA_NEW })
		const households = (await fake.client.query(
			api.householdMembers.listHouseholdsForUser,
			{},
		)) as Array<{ householdId: string }>
		expect(households.map((row) => row.householdId)).not.toContain(other)
	})

	test("the same join again answers 'already used' and makes no second account", async () => {
		const input = { inviteToken: INVITE_TOKEN, attemptId: "j1", ...MIA_NEW }
		expect(await run("join_household", input)).toMatchObject({ ok: true })
		expect(await run("join_household", input)).toMatchObject({
			ok: false,
			code: "invite_used",
			message: "This invite has already been used. Sign in instead.",
		})
		expect(fake.db.all("users").filter((user) => user.email === MIA_NEW.email)).toHaveLength(1)
	})

	test("an existing address is sent to sign in first", async () => {
		const result = await run("join_household", {
			inviteToken: INVITE_TOKEN,
			attemptId: "j1",
			...MIA_NEW,
			email: "chris@example.com",
		})
		expect(result).toMatchObject({
			ok: false,
			code: "email_in_use",
			message: "An account with this email already exists. Sign in, then open the invite again.",
		})
	})

	test("an expired invite asks for a new one", async () => {
		seedInvite(fake.db, household, { now: NOW, token: "stale", expiresAt: NOW - 1 })
		const result = await run("join_household", {
			inviteToken: "stale",
			attemptId: "j1",
			...MIA_NEW,
		})
		expect(result).toMatchObject({
			ok: false,
			code: "invite_expired",
			message: "This invite has expired. Ask for a new one.",
		})
	})
})

describe("accept_invite (signed in)", () => {
	test("joins the household; joining again is joining once", async () => {
		const household = seedHousehold(fake.db)
		seedInvite(fake.db, household, { now: NOW })
		const sam = fake.db.insert("users", { name: "Sam", email: "sam@example.com" })
		setViewer(fake.db, sam)
		expect(await run("accept_invite", { token: INVITE_TOKEN })).toMatchObject({
			ok: true,
			data: { householdId: household.householdId },
		})
		expect(await run("accept_invite", { token: INVITE_TOKEN })).toMatchObject({ ok: true })
		expect(fake.db.all("householdMembers").filter((row) => row.userId === sam)).toHaveLength(1)
	})

	test("an unknown invite link gets invite copy, not the backend's words", async () => {
		const sam = fake.db.insert("users", { name: "Sam", email: "sam@example.com" })
		setViewer(fake.db, sam)
		expect(await run("accept_invite", { token: "nope" })).toMatchObject({
			ok: false,
			code: "not_found",
			message: "This invite link doesn't work. Ask for a new one.",
		})
	})
})

test("start_fresh_household gives an account with no household a new one", async () => {
	const sam = fake.db.insert("users", { name: "Sam", email: "sam@example.com" })
	setViewer(fake.db, sam)
	expect(await fake.client.query(api.householdMembers.listHouseholdsForUser, {})).toEqual([])
	expect(await run("start_fresh_household", {})).toMatchObject({ ok: true })
	expect(await fake.client.query(api.householdMembers.listHouseholdsForUser, {})).toHaveLength(1)
})

test("only the instance owner reads the setup checklist, with the keys the deployment has", async () => {
	const household = seedHousehold(fake.db)
	seedClaimedInstance(fake.db, household, { now: NOW, keys: { agentKeySet: true } })
	setViewer(fake.db, household.userIds.ana)
	expect(await fake.client.query(api.selfHost.setupStatus, {})).toEqual({
		ok: true,
		claimed: true,
		agentKeySet: true,
		voiceKeySet: false,
		emailKeySet: false,
		webSearchKeySet: false,
		invitesSent: false,
	})
	setViewer(fake.db, household.userIds.chris)
	expect(await fake.client.query(api.selfHost.setupStatus, {})).toEqual({
		ok: false,
		code: "forbidden",
	})
})

describe("sign_in_social", () => {
	test("starts Apple sign-in with the presented invite as its return path", async () => {
		unlink()
		unlink = linkAuth({
			...auth,
			signInSocial: async (input) => {
				expect(input).toEqual({ provider: "apple", next: "/join?token=fixture-invite" })
				return { ok: true }
			},
		})
		expect(
			await run("sign_in_social", { provider: "apple", next: "/join?token=fixture-invite" }),
		).toMatchObject({ ok: true })
	})

	test("sanitises an external next path before handing it to Google", async () => {
		unlink()
		unlink = linkAuth({
			...auth,
			signInSocial: async (input) => {
				expect(input).toEqual({ provider: "google", next: "/" })
				return {
					ok: false,
					code: "auth_failed",
					message: "Signing in didn't work, so try again in a minute.",
				}
			},
		})
		expect(
			await run("sign_in_social", { provider: "google", next: "//elsewhere.test" }),
		).toMatchObject({ ok: false, code: "auth_failed" })
	})

	test("without a linked auth, social sign-in says it is not ready", async () => {
		unlink()
		expect(await run("sign_in_social", { provider: "apple" })).toMatchObject({
			ok: false,
			code: "auth_unavailable",
		})
	})

	test("refuses unsupported providers before sending a request", async () => {
		expect(await run("sign_in_social", { provider: "other" })).toMatchObject({ ok: false })
	})
})
