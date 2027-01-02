// Settings writes on the fake backend, through the runner: invites by link, offers, member
// management with its confirms, tokens shown once, export and account deletion.
import { describe, expect, test } from "vitest"
import { type ConfirmRequest, createRegistry, createRunner } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import { createScreenContext } from "@/context/screen-context"
import { type MemberKey, seedHousehold } from "../../../fixtures/household"
import { seedSettings } from "../../../fixtures/household/settings"
import { settingsWorldHandlers } from "../../../fixtures/household/settings-fakes"
import { SETTINGS_CONTEXT_KEY } from "./actions/confirm-copy"
import { settingsSectionAt, settingsSectionBack } from "./actions/sections"
import { settingsActions } from "./index"

type CopyOf = { confirmCopy?: (input: Record<string, unknown>, screen: unknown) => unknown }

function setup(
	options: {
		signedInAs?: MemberKey
		answer?: boolean
		/** Runs while the confirm dialog is "open", before it answers. */
		whileAsking?: () => Promise<void>
	} = {},
) {
	const fake = createFakeBackend({ handlers: settingsWorldHandlers })
	const seeded = seedHousehold(fake.db)
	const settings = seedSettings(fake.db, seeded, { signedInAs: options.signedInAs })
	const asked: ConfirmRequest[] = []
	const screen = createScreenContext()
	const runner = createRunner({
		registry: createRegistry([...settingsActions]),
		client: fake.client,
		screen,
		confirm: async (request) => {
			asked.push(request)
			await options.whileAsking?.()
			return options.answer ?? true
		},
	})
	const run = (name: string, input: unknown = {}) => runner.run(name, input, { source: "pointer" })
	const members = () =>
		fake.client.query(api.householdMembers.listHouseholdMembers, {
			householdId: seeded.householdId,
		}) as Promise<Array<{ userId: string; role: string }>>
	return { fake, seeded, settings, asked, screen, run, members }
}

/** Household on screen: where an invite link is made (its list shows and copies it). */
const onHousehold = (screen: ReturnType<typeof createScreenContext>) =>
	screen.publish(SETTINGS_CONTEXT_KEY, { phase: "orient", value: { section: "household" } })

describe("pages", () => {
	test("a page's older address stands for it, and nothing else does", () => {
		expect(["general", "keyboard", "preferences", "connected-apps"].map(settingsSectionAt)).toEqual(
			["you", "you", "food", "agents"],
		)
		expect(settingsSectionAt("you")).toBe("you")
		for (const other of ["nowhere", "constructor"]) expect(settingsSectionAt(other)).toBeUndefined()
	})

	test("‹ leads to the page a page was opened from; on the desktop the menu does the rest", () => {
		expect(settingsSectionBack("delete-account", { phone: false })?.href).toBe("/settings/account")
		expect(settingsSectionBack("account", { phone: true })?.href).toBe("/settings/you")
		expect(settingsSectionBack("food", { phone: true })?.href).toBe("/settings")
		expect(settingsSectionBack("food", { phone: false })).toBeUndefined()
	})
})

describe("safety rules", () => {
	test("a suggested safety rule counts once accepted, and waits again after Undo", async () => {
		const { fake, run } = setup()
		const id = fake.db.insert("contextDocProposals", {
			adds: ["- Chris: shellfish allergy"],
			status: "pending",
		})
		const safety = () =>
			fake.db.all("contextDocs").find((doc) => doc.kind === "safety")?.content ?? ""
		const waiting = () => fake.client.query(api.context.docs.listSafetyProposals, {})
		const yes = await run("accept_safety_suggestion", { id })
		if (!yes.ok || !yes.runId) throw new Error("no run to undo")
		expect(safety()).toBe("- Chris: shellfish allergy")
		expect(await waiting()).toEqual([])
		expect(await run("accept_safety_suggestion", { id })).toMatchObject({ code: "conflict" })
		await fake.client.mutation(api.changeLog.undoRunPublic, { runId: yes.runId })
		expect(safety()).toBe("")
		expect(await waiting()).toMatchObject([{ id }])
		expect(
			await run("dismiss_safety_suggestion", { id, rule: "Chris: shellfish allergy" }),
		).toMatchObject({ ok: true })
		expect(safety()).toBe("")
		expect(await waiting()).toEqual([])
	})
})

describe("invites", () => {
	test("an owner's invite link opens this app's join page and waits in the pending list", async () => {
		const { fake, seeded, screen, run } = setup()
		expect(await run("invite_member")).toMatchObject({ ok: false, code: "unavailable" })
		onHousehold(screen)
		const result = await run("invite_member")
		if (!result.ok) throw new Error(result.message)
		const { inviteUrl } = result.data as { inviteUrl: string }
		expect(inviteUrl).toMatch(/^\/join\?token=invite_/)
		const token = new URLSearchParams(inviteUrl.split("?")[1]).get("token")
		const pending = (await fake.client.query(api.householdInvites.listHouseholdInvites, {
			householdId: seeded.householdId,
			status: "pending",
		})) as Array<{ token: string }>
		expect(pending.map((row) => row.token)).toContain(token)
	})

	test("a revoked invite leaves the pending list", async () => {
		const { fake, seeded, settings, run } = setup()
		expect(await run("revoke_invite", { token: settings.pendingInviteToken })).toMatchObject({
			ok: true,
		})
		const pending = (await fake.client.query(api.householdInvites.listHouseholdInvites, {
			householdId: seeded.householdId,
			status: "pending",
		})) as Array<{ token: string }>
		expect(pending.map((row) => row.token)).not.toContain(settings.pendingInviteToken)
	})

	test("an invite an agent got ready becomes a link on the owner's tap, or goes", async () => {
		const { fake, seeded, settings, screen, run } = setup()
		const id = settings.preparedInviteId
		expect(await run("confirm_prepared_invite", { id })).toMatchObject({ code: "unavailable" })
		onHousehold(screen)
		const result = await run("confirm_prepared_invite", { id })
		if (!result.ok) throw new Error(result.message)
		expect(result.data).toMatchObject({
			inviteUrl: expect.stringMatching(/^\/join\?token=invite_/),
		})
		const waiting = { householdId: seeded.householdId }
		expect(await fake.client.query(api.householdInvites.listPreparedInvites, waiting)).toEqual([])
		expect(await run("confirm_prepared_invite", { id })).toMatchObject({ code: "not_found" })
		expect(await run("dismiss_prepared_invite", { id })).toMatchObject({ ok: true })
	})

	test("a member cannot invite; the backend's refusal comes back as copy", async () => {
		const { screen, run } = setup({ signedInAs: "chris" })
		onHousehold(screen)
		expect(await run("invite_member")).toMatchObject({
			ok: false,
			code: "forbidden",
			outcome: "rejected",
		})
	})

	test("joining an offer makes that household the person's own and names it", async () => {
		const { fake, settings, run } = setup({ signedInAs: "chris" })
		expect(await run("accept_invite_offer", { token: settings.offerToken })).toMatchObject({
			ok: true,
			summary: "You joined Lindqvist Table",
		})
		expect(await fake.client.query(api.householdInvites.listMyInviteOffers, {})).toEqual([])
		expect(await fake.client.query(api.householdMembers.getMyDefaultHousehold, {})).toBe(
			settings.otherHouseholdId,
		)
	})
})

describe("members", () => {
	test("making someone an owner asks first; a no changes nothing", async () => {
		const { seeded, asked, run, members } = setup({ answer: false })
		const result = await run("transfer_ownership", {
			householdId: seeded.householdId,
			userId: seeded.userIds.chris,
		})
		expect(result).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })
		expect(asked.map((request) => request.def.name)).toEqual(["transfer_ownership"])
		const chris = (await members()).find((m) => m.userId === seeded.userIds.chris)
		expect(chris?.role).toBe("member")
	})

	test("a yes makes them an owner, named in the answer", async () => {
		const { seeded, run, members } = setup()
		expect(
			await run("transfer_ownership", {
				householdId: seeded.householdId,
				userId: seeded.userIds.chris,
			}),
		).toMatchObject({
			ok: true,
			summary: "Chris is now an owner",
		})
		const chris = (await members()).find((m) => m.userId === seeded.userIds.chris)
		expect(chris?.role).toBe("owner")
	})

	test("the confirm names the person and the household from what Settings shows", () => {
		const { seeded, screen } = setup()
		screen.publish(SETTINGS_CONTEXT_KEY, {
			phase: "orient",
			value: {
				household: {
					id: seeded.householdId,
					name: "Ana's Kitchen",
					members: [{ userId: seeded.userIds.chris, name: "Chris" }],
				},
			},
		})
		const copy = (name: string, input: Record<string, unknown>) =>
			(settingsActions.find((def) => def.name === name) as CopyOf).confirmCopy?.(input, screen)
		expect(copy("transfer_ownership", { userId: seeded.userIds.chris })).toMatchObject({
			title: "Make Chris an owner?",
			description: "They can manage members, invites, and the household alongside you.",
		})
		expect(copy("remove_member", { userId: seeded.userIds.chris })).toMatchObject({
			title: "Remove Chris?",
			tone: "destructive",
		})
		expect(copy("leave_household", { householdId: seeded.householdId })).toMatchObject({
			title: "Leave Ana's Kitchen?",
		})
		// A question about another household never borrows the name on screen.
		expect(copy("leave_household", { householdId: "elsewhere" })).toMatchObject({
			title: "Leave this household?",
		})
	})

	test("a removed member leaves the list", async () => {
		const { seeded, run, members } = setup()
		expect(
			await run("remove_member", { householdId: seeded.householdId, userId: seeded.userIds.mia }),
		).toMatchObject({ ok: true })
		expect((await members()).map((m) => m.userId)).not.toContain(seeded.userIds.mia)
	})

	test("the only owner cannot leave, from any surface; nothing changes", async () => {
		const { seeded, run, members } = setup()
		expect(await run("leave_household", { householdId: seeded.householdId })).toMatchObject({
			ok: false,
			code: "sole_owner",
			message: "You're the only owner. Make someone else an owner before you leave.",
		})
		expect(await members()).toHaveLength(3)
	})

	test("a member can leave; the household keeps the rest", async () => {
		const { fake, seeded, run } = setup({ signedInAs: "chris" })
		expect(await run("leave_household", { householdId: seeded.householdId })).toMatchObject({
			ok: true,
			summary: "Left the household",
		})
		const rows = fake.db.all("householdMembers").filter((m) => m.householdId === seeded.householdId)
		expect(rows.map((m) => m.userId).sort()).toEqual(
			[seeded.userIds.ana, seeded.userIds.mia].sort(),
		)
	})
})

describe("a household switch while a confirm is open", () => {
	// The question was about the household on screen. Another tab making a different household the
	// default before the answer must not move the write there: the id travels in the input.
	function twoHouseholds(signedInAs: MemberKey) {
		let switchTo = ""
		const world = setup({
			signedInAs,
			whileAsking: async () => {
				await world.fake.client.mutation(api.householdMembers.setDefaultHousehold, {
					householdId: switchTo,
				})
			},
		})
		const { fake, seeded } = world
		const second = fake.db.insert("households", { name: "Second home", defaultServings: 2 })
		fake.db.insert("householdMembers", {
			householdId: second,
			userId: seeded.userIds.ana,
			role: "owner",
		})
		for (const key of ["chris", "mia"] as const)
			fake.db.insert("householdMembers", {
				householdId: second,
				userId: seeded.userIds[key],
				role: "member",
			})
		switchTo = second
		const roleIn = (householdId: string, userId: string) =>
			fake.db
				.all("householdMembers")
				.find((m) => m.householdId === householdId && m.userId === userId)?.role ?? null
		return { ...world, second, roleIn }
	}

	test("Leave leaves the household it asked about", async () => {
		const { seeded, run, second, roleIn } = twoHouseholds("chris")
		expect(await run("leave_household", { householdId: seeded.householdId })).toMatchObject({
			ok: true,
		})
		expect(roleIn(seeded.householdId, seeded.userIds.chris)).toBeNull()
		expect(roleIn(second, seeded.userIds.chris)).toBe("member")
	})

	test("Remove and Make owner act on the household they asked about", async () => {
		const { seeded, run, second, roleIn } = twoHouseholds("ana")
		const mia = { householdId: seeded.householdId, userId: seeded.userIds.mia }
		expect(await run("remove_member", mia)).toMatchObject({ ok: true })
		expect(roleIn(seeded.householdId, seeded.userIds.mia)).toBeNull()
		expect(roleIn(second, seeded.userIds.mia)).toBe("member")
		const chris = { householdId: seeded.householdId, userId: seeded.userIds.chris }
		expect(await run("transfer_ownership", chris)).toMatchObject({ ok: true })
		expect(roleIn(seeded.householdId, seeded.userIds.chris)).toBe("owner")
		expect(roleIn(second, seeded.userIds.chris)).toBe("member")
	})
})

describe("tokens", () => {
	test("a new token comes back once; the list shows its label, never its value", async () => {
		const { fake, seeded, run } = setup()
		const created = await run("create_token", {
			householdId: seeded.householdId,
			label: "Home dashboard",
			access: "readonly",
		})
		if (!created.ok) throw new Error(created.message)
		const { token } = created.data as { token: string }
		expect(token.length).toBeGreaterThan(12)
		const listed = await fake.client.query(api.bearerAuth.listMyConnectionTokens, {})
		expect(listed.map((row) => row.label)).toContain("Home dashboard")
		expect(JSON.stringify(listed)).not.toContain(token)
	})

	test("revoking asks first, then the token drops out of the list", async () => {
		const { fake, settings, asked, run } = setup()
		expect(await run("revoke_token", { tokenId: settings.tokenId })).toMatchObject({ ok: true })
		expect(asked.map((request) => request.def.name)).toEqual(["revoke_token"])
		const listed = await fake.client.query(api.bearerAuth.listMyConnectionTokens, {})
		expect(connectedTokensSchema.parse(listed)).toEqual([])
	})
})

describe("account", () => {
	test("export returns a link to the household's file", async () => {
		const { run } = setup()
		const result = await run("export_data")
		expect(result).toMatchObject({ ok: true, data: { url: expect.stringMatching(/^data:/) } })
	})

	test("deleting the account needs DELETE typed, then asks, then erases the person", async () => {
		const { fake, seeded, asked, run } = setup()
		expect(await run("delete_account", { confirmation: "delete" })).toMatchObject({
			ok: false,
			code: "invalid_input",
		})
		expect(asked).toEqual([])
		expect(await run("delete_account", { confirmation: "DELETE" })).toMatchObject({ ok: true })
		expect(asked.map((request) => request.def.name)).toEqual(["delete_account"])
		expect(fake.db.get(seeded.userIds.ana)).toBeNull()
	})
})
