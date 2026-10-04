import "../../../design-system/styles/app.css"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { api, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, createScriptedChat, sseTurn } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { libraryActions } from "@/domains/library"
import { HOUSEHOLD } from "../../../../fixtures/household"
import { seedSecondHousehold } from "../../../../fixtures/household/library"
import { seedFirstSession } from "../../../../fixtures/household/onboarding"
import { onboardingTestHandlers } from "../../../../fixtures/household/onboarding-fakes"
import { loadOnboardingScreen, onboardingActions } from "../index"
import { createDraftStore } from "./draft"

async function openBring() {
	const fake = createFakeBackend({ handlers: onboardingTestHandlers })
	const household = seedFirstSession(fake.db)
	const member = HOUSEHOLD.members[0]
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: member.email, password: "fake-password", name: member.name }],
			signedInAs: member.email,
		}),
		chat: createScriptedChat((request) =>
			sseTurn(`t_${request.clientTurnId}`, request.clientTurnId, "Done."),
		),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	const runner = createRunner({
		registry: createRegistry([...onboardingActions, ...libraryActions]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const { OnboardingScreen } = await loadOnboardingScreen()
	const screen = await render(
		<BackendProvider runtime={runtime}>
			<ActionsProvider runner={runner}>
				<OnboardingScreen
					step="plan"
					draft={createDraftStore(null, { text: "Me", asked: true })}
					onNavigate={() => {}}
				/>
			</ActionsProvider>
		</BackendProvider>,
	)
	await expect.element(screen.getByRole("heading", { name: "Bring a few recipes" })).toBeVisible()
	return { fake, household, screen }
}

afterEach(() => {
	delete document.documentElement.dataset.theme
})

test.each([
	[390, 844, "light"],
	[390, 844, "dark"],
	[1440, 900, "light"],
	[1440, 900, "dark"],
] as const)(
	"at %i×%i in %s, Bring these refuses a household switch and keeps the recipe",
	async (width, height, theme) => {
		await page.viewport(width, height)
		document.documentElement.dataset.theme = theme
		const { fake, household, screen } = await openBring()
		const field = screen.getByRole("textbox", { name: "Recipe links or a recipe" })
		const recipe = "Buttered toast. 2 slices bread. Toast and butter."
		await userEvent.fill(field, recipe)
		await expect.element(screen.getByRole("button", { name: "Bring these" })).toBeEnabled()
		const cabin = seedSecondHousehold(fake.db, household)
		await fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId: cabin })
		await screen.getByRole("button", { name: "Bring these" }).click()
		await fake.settle()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent(
				"You switched to The cabin in another tab, so nothing was imported. Close this and open it again to import into The cabin.",
			)
		await expect.element(field).toHaveValue(recipe)
		expect(fake.db.all("importJobs").filter((job) => job.householdId === cabin)).toEqual([])
		expect(fake.db.all("importJobs")).toEqual([])
		if (import.meta.env.VITE_R3_SHOTS)
			await page.screenshot({
				path: `${import.meta.env.VITE_R3_SHOTS}/bring-${width}-${theme}.png`,
			})
	},
)

test.each([
	["Buttered toast. 2 slices bread. Toast and butter.", 1],
	["https://recipes.example.test/toast\nhttps://recipes.example.test/soup", 2],
] as const)(
	"Bring these imports %s into the household where the form opened",
	async (recipe, count) => {
		const { fake, household, screen } = await openBring()
		const field = screen.getByRole("textbox", { name: "Recipe links or a recipe" })
		await userEvent.fill(field, recipe)
		await screen.getByRole("button", { name: "Bring these" }).click()
		await expect.element(field).toHaveValue("")
		const jobs = fake.db.all("importJobs")
		expect(jobs).toHaveLength(count)
		for (const job of jobs) expect(job.householdId).toBe(household.householdId)
		await expect.element(screen.getByRole("list", { name: "Your imports" })).toBeVisible()
	},
)
