import "@/design-system/styles/app.css"
import { afterEach, expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { BackendProvider, type BackendRuntime } from "@/backend"
import { createFakeBackend, createFakeClock, createScriptedChat } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { seedHousehold } from "../../../../fixtures/household"
import { seedPlan } from "../../../../fixtures/household/plan"
import { PlanScreen, planActions } from "../index"

afterEach(() => {
	delete document.documentElement.dataset.theme
})

// Literal calendar dates, independent of the Plan's day arithmetic.
test.each([
	["2026-10-03", "2026-10-04"],
	["2026-10-04", "2026-10-05"],
	["2026-10-31", "2026-11-01"],
])("tomorrow's suggestion survives the boundary from %s to %s", async (today, tomorrow) => {
	const clock = createFakeClock(new Date(`${today}T12:00:00`).getTime())
	const fake = createFakeBackend({ now: clock.now })
	const household = seedHousehold(fake.db)
	seedPlan(fake.db, household, today)
	const screen = createScreenContext()
	const runner = createRunner({
		registry: createRegistry(planActions),
		client: fake.client,
		screen,
		acks: { show() {} },
	})
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: "ana@example.com", password: "x", name: "Ana" }],
			signedInAs: "ana@example.com",
		}),
		clock,
		chat: createScriptedChat(() => {
			throw new Error("No chat in this test")
		}),
		connection: observeConnection(fake.client, { clock }),
		appOrigins: [],
	}
	for (const width of [390, 1440]) {
		await page.viewport(width, 844)
		for (const theme of ["light", "dark"]) {
			document.documentElement.dataset.theme = theme
			for (const view of ["list", "grid"] as const) {
				if (view === "grid" && width === 390) continue
				const mounted = await render(
					<BackendProvider runtime={runtime}>
						<ScreenContextProvider store={screen}>
							<ActionsProvider runner={runner}>
								<PlanScreen search={{ view }} onSearch={() => {}} navigate={() => {}} />
							</ActionsProvider>
						</ScreenContextProvider>
					</BackendProvider>,
				)
				await expect
					.element(
						page.getByRole("link", {
							name: "Miso glazed salmon, Tomorrow, Dinner, Suggested",
							exact: true,
						}),
					)
					.toBeVisible()
				expect(screen.read().data["plan-meals"]).toContainEqual(
					expect.objectContaining({
						title: "Miso glazed salmon",
						date: tomorrow,
						status: "suggested",
					}),
				)
				await mounted.unmount()
			}
		}
	}
	runtime.connection.dispose()
})
