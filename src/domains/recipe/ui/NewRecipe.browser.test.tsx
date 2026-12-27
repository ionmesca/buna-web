// New recipe, the editor on a blank recipe (a self-hosted Buna, which has no import): it asks for
// nothing until something is written, and Save sends all of it and opens the recipe.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router"
import { expect, test, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type Ack, ActionsProvider, createRegistry, createRunner, undoRun } from "@/actions"
import { BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, type FakeContext, fakeHandlers } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { seedHousehold } from "../../../../fixtures/household"
import { recipeActions } from "../index"
import { RecipeEditor } from "./EditScreen"

vi.mock("@/backend", async (original) => ({
	...(await original<typeof import("@/backend")>()),
	withoutAssistant: () => true,
}))

const NOW = new Date(2026, 9, 4, 18, 0).getTime()

/** The self-hosted backend's rule (self-host/convex/lib/extra.ts), as far as the page can tell. */
const create = (ctx: FakeContext, { changeRunId, ...fields }: Record<string, unknown>) => ({
	success: true,
	id: ctx.db.insert("recipes", fields),
	receipt: { recovery: { class: "reversible", undoHandle: changeRunId } },
})

function newHarness() {
	const fake = createFakeBackend({
		now: () => NOW,
		handlers: { ...fakeHandlers, "recipes:create": create },
	})
	seedHousehold(fake.db)
	const acks: Ack[] = []
	const closed: Array<string | undefined> = []
	const screen = createScreenContext()
	const runner = createRunner({
		registry: createRegistry([...recipeActions, undoRun]),
		client: fake.client,
		screen,
		acks: { show: (ack) => acks.push(ack) },
	})
	const runtime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({ users: [] }),
		chat: {} as BackendRuntime["chat"],
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	} satisfies BackendRuntime
	const open = async () => {
		const root = createRootRoute({
			component: () => <RecipeEditor onClose={(saved) => closed.push(saved)} />,
		})
		const router = createRouter({
			routeTree: root,
			history: createMemoryHistory({ initialEntries: ["/"] }),
		})
		return await render(
			<BackendProvider runtime={runtime}>
				<ScreenContextProvider store={screen}>
					<ActionsProvider runner={runner}>
						<RouterProvider router={router} />
					</ActionsProvider>
				</ScreenContextProvider>
			</BackendProvider>,
		)
	}
	return { fake, acks, closed, open }
}

test("a new recipe is written, saved whole and opened", async () => {
	await page.viewport(390, 844)
	const { fake, acks, closed, open } = newHarness()
	const screen = await open()
	const title = screen.getByLabelText("Title")
	const save = screen.getByRole("button", { name: "Save", exact: true })
	await expect.element(screen.getByRole("heading", { name: "New recipe" })).toBeVisible()
	await expect.element(title).not.toHaveAttribute("aria-invalid")
	await expect.element(save).toBeDisabled()

	await screen.getByLabelText("Ingredient 1", { exact: true }).fill("red lentils")
	await expect.element(title).toHaveAttribute("aria-invalid", "true")
	await expect.element(save).toBeDisabled()
	await title.fill("Dal")
	await screen.getByLabelText("Ingredient 1 amount").fill("200 g")
	await screen.getByLabelText("Step 1").fill("Simmer for 20 minutes.")
	await save.click()

	await expect.poll(() => closed).toHaveLength(1)
	const recipe = fake.db.get(String(closed[0]))
	expect(recipe).toMatchObject({
		title: "Dal",
		servings: 2,
		ingredients: [{ raw: "200 g red lentils", name: "red lentils", amount: 200, unit: "g" }],
		steps: [{ text: "Simmer for 20 minutes." }],
	})
	expect(acks.at(-1)).toMatchObject({ message: "Recipe saved", undo: { name: "undo_run" } })

	// The editor stays up until the recipe's page can draw: a second press writes no second recipe.
	await save.click()
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(fake.db.all("recipes").filter((row) => row.title === "Dal")).toHaveLength(1)
	expect(closed).toHaveLength(1)
})

test("left blank, Cancel just leaves", async () => {
	await page.viewport(390, 844)
	const { closed, open } = newHarness()
	const screen = await open()
	await screen.getByRole("button", { name: "Cancel" }).click()
	expect(closed).toEqual([undefined])
})
