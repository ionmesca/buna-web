// Session's review shots on the seeded lane (S1): the sign-in page signed out, native's no-household
// recovery, and sign-in after a wrong password.
//
// The runner opens every domain signed in as the owner. These frames drop the session from this tab
// only (cookies and storage), never through sign_out: that would end the session the run saved for
// the owner. The recovery page needs an account with no household, so a throwaway member joins Ana's
// household by link on the local lane (as e2e/settings.spec.ts makes its member), deletes the
// household sign-up gave it and is removed from Ana's, then signs in once; the later frames find it
// still signed in.
//
// Order matters: the wrong-password frames come last, so the member's one sign-in never waits
// behind a run of refused ones.
import { expect, type Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"
import { anonymous, signIn, TEST_OWNER } from "../support/backend.ts"

type Account = { email: string; password: string }

/**
 * Forgets this tab's session without signing the owner out on the backend. It clears storage from a
 * plain file on the same origin, so no live auth request of the app can write the session back.
 */
async function signedOut(page: Page) {
	await page.goto("/manifest.webmanifest")
	await page.context().clearCookies()
	await page.evaluate(() => {
		localStorage.clear()
		sessionStorage.clear()
	})
}

const emailField = (page: Page) => page.getByLabel("Email", { exact: true })

async function signInPage(page: Page) {
	await signedOut(page)
	await page.goto("/sign-in")
	await expect(emailField(page)).toBeVisible()
	await page.evaluate(() => document.fonts.ready)
}

async function signInHere(page: Page, account: Account) {
	await emailField(page).fill(account.email)
	await page.getByLabel("Password", { exact: true }).fill(account.password)
	await page.getByRole("button", { name: "Sign in", exact: true }).click()
}

/** One throwaway member per run: joins Ana's household by link, then is removed from it. */
let leaver: Promise<Account> | null = null
function accountWithNoHousehold(): Promise<Account> {
	leaver ??= (async () => {
		const owner = await signIn("seeded")
		const { householdId } = await owner.query<{ householdId: string }>("households:getHousehold")
		const memberIds = async () =>
			(
				await owner.query<{ userId: string }[]>("householdMembers:listHouseholdMembers", {
					householdId,
				})
			).map((row) => row.userId)
		const before = await memberIds()
		const invite = await owner.mutation<{ token: string }>("householdInvites:createInvite", {
			householdId,
			role: "member",
		})
		const account = {
			email: `left-${crypto.randomUUID().slice(0, 8)}@anas-kitchen.test`,
			password: crypto.randomUUID(),
		}
		const joined = await anonymous("seeded").action<{ ok: boolean; code?: string }>(
			"selfHost:acceptInviteWithPassword",
			{ inviteToken: invite.token, ...account, name: "Chris" },
		)
		if (!joined.ok) throw new Error(`the throwaway member could not join: ${joined.code}`)
		const memberId = (await memberIds()).find((id) => !before.includes(id))
		if (!memberId) throw new Error("the throwaway member is not in the household")
		// Sign-up also gave the member a household of their own: they delete it (theirs to delete),
		// and Ana removes them from hers.
		const member = await signIn("seeded", account)
		const theirs = async () =>
			member.query<Array<{ householdId: string }>>("householdMembers:listHouseholdsForUser")
		for (const own of (await theirs()).filter((row) => row.householdId !== householdId))
			await member.mutation("householdPurge:deleteHousehold", { householdId: own.householdId })
		await owner.mutation("householdMembers:removeHouseholdMember", {
			householdId,
			userId: memberId,
		})
		await expect
			.poll(async () => (await theirs()).length, { timeout: 30_000, intervals: [500] })
			.toBe(0)
		return account
	})()
	return leaver
}

async function noHousehold(page: Page) {
	const account = await accountWithNoHousehold()
	const recovery = page.getByRole("heading", { name: "This account has no household" })
	const shell = page.locator("[data-shell=desktop], [data-shell=mobile]")
	await expect(recovery.or(emailField(page)).or(shell)).toBeVisible({ timeout: 15_000 })
	if (!(await recovery.isVisible())) {
		await signInPage(page)
		await signInHere(page, account)
	}
	await expect(recovery).toBeVisible({ timeout: 20_000 })
	await page.evaluate(() => document.fonts.ready)
}

export const shots: Shot[] = [
	{ name: "sign-in", path: "/sign-in", setup: signInPage },
	{ name: "no-household", path: "/plan", setup: noHousehold },
	// Last (see the header).
	{
		name: "sign-in-wrong-password",
		path: "/sign-in",
		setup: async (page) => {
			await signInPage(page)
			await signInHere(page, { email: TEST_OWNER.email, password: "not the password" })
			await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toBeVisible()
		},
	},
]
