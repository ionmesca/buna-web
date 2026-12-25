// The seeded LOCAL lane, with the fake model: an empty household's Bring form survives a switch
// in another tab, refuses to import into that household, and keeps the recipe for a safe retry
// that saves it into the household the form opened for.
import { expect, type Page, test } from "@playwright/test"
import { anonymous, type Session, signIn } from "./support/backend.ts"

type Household = { householdId: string; name: string }
type Job = { _id: string; status: string }

/** Public invite and recovery paths make a second, empty household on loopback only. */
async function emptyHousehold(owner: Session, home: Household) {
	const account = {
		email: `onboarding-${crypto.randomUUID().slice(0, 8)}@example.test`,
		password: "local e2e only, not a secret",
		name: "Casey",
	}
	const invitation = await owner.mutation<{ token: string }>("householdInvites:createInvite", {
		householdId: home.householdId,
		role: "member",
	})
	const joined = await anonymous("seeded").action<{ ok: boolean; code?: string }>(
		"selfHost:acceptInviteWithPassword",
		{ inviteToken: invitation.token, ...account },
	)
	if (!joined.ok) throw new Error(`the local account could not join: ${joined.code}`)
	const member = await signIn("seeded", account)
	await member.mutation("householdMembers:leaveHousehold", { householdId: home.householdId })
	await member.mutation("users:ensureMyHousehold")
	const household = await member.query<Household>("households:getHousehold")
	const invite = await member.mutation<{ token: string }>("householdInvites:createInvite", {
		householdId: household.householdId,
		role: "member",
	})
	await owner.mutation("householdInvites:acceptInvite", { token: invite.token })
	await owner.mutation("householdMembers:setDefaultHousehold", {
		householdId: household.householdId,
	})
	return household
}

/** The same people-only action Settings uses, run in a separate signed-in tab. */
async function switchInTab(page: Page, householdId: string) {
	await page.goto("/settings/household")
	await expect(page.locator('[data-settings="household"]')).toBeVisible()
	const result = await page.evaluate(
		(id) =>
			(
				window as unknown as {
					__buna: { actions: { run(name: string, input: unknown): Promise<{ ok: boolean }> } }
				}
			).__buna.actions.run("set_default_household", { householdId: id }),
		householdId,
	)
	expect(result.ok).toBe(true)
}

test("Import keeps a recipe after another tab switches household, then safely retries", async ({
	page,
	context,
}) => {
	test.setTimeout(90_000)
	const owner = await signIn("seeded")
	const home = await owner.query<Household>("households:getHousehold")
	const opened = await emptyHousehold(owner, home)
	const otherTab = await context.newPage()
	try {
		const before = await owner.query<Job[]>("importJobs:getVisibleJobs", {
			householdId: home.householdId,
		})
		await page.goto("/onboarding/plan")
		await expect(page.getByRole("heading", { name: "Import a few recipes" })).toBeVisible()
		const text =
			"Recipe name: Buttered toast. Ingredients: 2 slices bread; 1 tbsp butter. Toast the bread. Butter it."
		const field = page.getByRole("textbox", { name: "Recipe links or a recipe" })
		await field.fill(text)
		await expect(page.getByRole("button", { name: "Import", exact: true })).toBeEnabled()
		await switchInTab(otherTab, home.householdId)
		await expect(page.getByRole("button", { name: "Plan my meals", exact: true })).toBeVisible()
		await page.getByRole("button", { name: "Import", exact: true }).click()
		await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
			`You switched to ${home.name} in another tab, so nothing was imported. Reopen this to import into ${home.name}.`,
		)
		await expect(field).toHaveValue(text)
		expect(
			await owner.query<Job[]>("importJobs:getVisibleJobs", { householdId: home.householdId }),
		).toEqual(before)
		expect(
			await owner.query<Job[]>("importJobs:getVisibleJobs", { householdId: opened.householdId }),
		).toEqual([])

		// Returning to the household the form opened for makes the kept text safe to submit.
		await switchInTab(otherTab, opened.householdId)
		await expect(page.getByRole("button", { name: "Plan my meals", exact: true })).toHaveCount(0)
		await page.getByRole("button", { name: "Import", exact: true }).click()
		await expect(field).toHaveValue("")
		// Every finished import ends as a saved recipe (backend, 11 Nov 2026): the told recipe lands
		// in the household the form opened for, its import resting there as saved (listed for a week).
		await expect
			.poll(
				async () =>
					(
						await owner.query<{ title: string }[]>("recipes:search", {
							householdId: opened.householdId,
							query: "Buttered toast",
						})
					).map((recipe) => recipe.title),
				{ timeout: 30_000 },
			)
			.toEqual(["Buttered toast"])
		await expect
			.poll(async () =>
				(
					await owner.query<Job[]>("importJobs:getVisibleJobs", {
						householdId: opened.householdId,
					})
				).map((job) => job.status),
			)
			.toEqual(["saved"])
		expect(
			await owner.query<Job[]>("importJobs:getVisibleJobs", { householdId: home.householdId }),
		).toEqual(before)
	} finally {
		await owner.mutation("householdMembers:setDefaultHousehold", { householdId: home.householdId })
		await owner.mutation("householdMembers:leaveHousehold", { householdId: opened.householdId })
		await otherTab.close()
	}
})
