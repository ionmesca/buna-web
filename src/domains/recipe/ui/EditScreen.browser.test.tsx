// The recipe editor in real Chromium over the fake backend (native RecipeEditView): it opens on what
// the Read page shows, Save sends only the edit and keeps everything else as stored, Undo puts the
// recipe back, and leaving with edits asks first.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router"
import { beforeEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type Ack, ActionsProvider, createRegistry, createRunner, undoRun } from "@/actions"
import { BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, fakeHandlers } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { createScreenContext, ScreenContextProvider } from "@/context"
import { seedHousehold } from "../../../../fixtures/household"
import { seedRecipes } from "../../../../fixtures/household/recipe"
import { recipeActions } from "../index"
import { RecipeEditor } from "./EditScreen"

const NOW = new Date(2026, 9, 4, 18, 0).getTime()

function editHarness() {
	const fake = createFakeBackend({ now: () => NOW, handlers: fakeHandlers })
	const recipes = seedRecipes(fake.db, seedHousehold(fake.db), NOW)
	const acks: Ack[] = []
	const closed: string[] = []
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
	const open = async (recipeId: string) => {
		const root = createRootRoute({
			component: () => <RecipeEditor recipeId={recipeId} onClose={() => closed.push("closed")} />,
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
	return { fake, recipes, acks, closed, open, runner }
}

let harness: ReturnType<typeof editHarness>

beforeEach(async () => {
	await page.viewport(390, 844)
	harness = editHarness()
})

test("Save sends only what changed, keeps the rest as stored, and Undo puts it back", async () => {
	const screen = await harness.open(harness.recipes.soup)
	const before = structuredClone(harness.fake.db.get(harness.recipes.soup))
	await expect.element(screen.getByLabelText("Title")).toHaveValue("Tomato soup with toast")
	await expect.element(screen.getByLabelText("Ingredient 2 amount")).toHaveValue("2 tbsp")
	const save = screen.getByRole("button", { name: "Save" })
	await expect.element(save).toBeDisabled()

	await screen.getByLabelText("Ingredient 2 amount").fill("3 tbsp")
	await screen.getByLabelText("Step 1", { exact: true }).fill("Roast the tomatoes at 200°C.")
	await save.click()

	await expect.poll(() => harness.closed).toEqual(["closed"])
	const after = harness.fake.db.get(harness.recipes.soup)
	const ingredients = after?.ingredients as Array<Record<string, unknown>>
	expect(ingredients[1]).toEqual({
		raw: "2 tbsp butter",
		name: "butter",
		amount: 3,
		unit: "tbsp",
		category: "dairy",
	})
	expect(ingredients[0]).toEqual((before?.ingredients as unknown[] | undefined)?.[0])
	// The step keeps its timer; only the text changed.
	expect(after?.steps).toEqual([
		{ text: "Roast the tomatoes at 200°C.", timerMinutes: 25 },
		{ text: "Blend with the butter and season. Toast the bread to serve alongside." },
	])
	expect(after?.title).toBe("Tomato soup with toast")
	const ack = harness.acks.find((a) => a.kind === "success")
	expect(ack?.message).toBe("Recipe saved")
	expect(ack?.undo).toBeDefined()

	if (ack?.undo) await harness.runner.run(ack.undo.name, ack.undo.input, { source: "pointer" })
	expect(harness.fake.db.get(harness.recipes.soup)?.ingredients).toEqual(before?.ingredients)
	expect(harness.fake.db.get(harness.recipes.soup)?.steps).toEqual(before?.steps)
})

test("Cancel with edits asks first, and keeps editing on Cancel; untouched, it just closes", async () => {
	const screen = await harness.open(harness.recipes.stew)
	await expect.element(screen.getByLabelText("Title")).toHaveValue("Lemony chickpea stew")
	await screen.getByRole("button", { name: "Cancel" }).click()
	expect(harness.closed).toEqual(["closed"])

	await screen.getByLabelText("Title").fill("Chickpea stew")
	await screen.getByRole("button", { name: "Cancel" }).click()
	const ask = page.getByRole("alertdialog", { name: "Discard changes?" })
	await expect.element(ask).toBeVisible()
	await ask.getByRole("button", { name: "Cancel" }).click()
	await expect.element(ask).not.toBeInTheDocument()
	await expect.element(screen.getByLabelText("Title")).toHaveValue("Chickpea stew")

	await screen.getByRole("button", { name: "Cancel" }).click()
	await page.getByRole("alertdialog").getByRole("button", { name: "Discard changes" }).click()
	expect(harness.closed).toEqual(["closed", "closed"])
	expect(harness.fake.db.get(harness.recipes.stew)?.title).toBe("Lemony chickpea stew")
})

test("Escape is Cancel: with edits it asks, and Escape again keeps editing", async () => {
	const screen = await harness.open(harness.recipes.stew)
	const title = screen.getByLabelText("Title")
	await title.fill("Chickpea stew")
	await userEvent.keyboard("{Escape}")
	const ask = page.getByRole("alertdialog", { name: "Discard changes?" })
	await expect.element(ask).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.element(ask).not.toBeInTheDocument()
	await expect.element(title).toHaveValue("Chickpea stew")
	expect(harness.closed).toEqual([])
})

test("a draft without a title cannot be saved, and says why", async () => {
	const screen = await harness.open(harness.recipes.stew)
	await screen.getByLabelText("Title").fill(" ")
	await expect.element(screen.getByRole("status")).toHaveTextContent("Give the recipe a title")
	await expect.element(screen.getByRole("button", { name: "Save" })).toBeDisabled()
})

test("an archived recipe, or one the household doesn't have, offers a way back instead", async () => {
	const archived = await harness.open(harness.recipes.risotto)
	await expect.element(archived.getByText("This recipe is archived")).toBeVisible()
	await archived.unmount()
	const missing = await harness.open("recipes_404")
	await expect.element(missing.getByText("This recipe isn't here")).toBeVisible()
	await missing.getByRole("button", { name: "Back to recipe" }).click()
	expect(harness.closed).toEqual(["closed"])
})

const focused = () => document.activeElement?.getAttribute("aria-label")

test("Return opens the next step, and Backspace in an empty one folds it back into the last", async () => {
	const screen = await harness.open(harness.recipes.soup)
	await screen.getByLabelText("Step 1", { exact: true }).click()
	await userEvent.keyboard("{Enter}")
	await expect.poll(focused).toBe("Step 2")
	await expect.element(screen.getByLabelText("Step 3", { exact: true })).toBeVisible()
	await userEvent.keyboard("{Backspace}")
	await expect.poll(focused).toBe("Step 1")
	await expect.element(screen.getByLabelText("Step 3", { exact: true })).not.toBeInTheDocument()
	// Back to what is stored: nothing to save.
	await expect.element(screen.getByRole("button", { name: "Save" })).toBeDisabled()
})

test("removing a row keeps the keyboard's place, down to Add", async () => {
	const screen = await harness.open(harness.recipes.soup)
	await screen.getByRole("button", { name: "Remove step 1" }).click()
	await expect.poll(focused).toBe("Remove step 1")
	await userEvent.keyboard("{Enter}")
	await expect.poll(() => document.activeElement?.textContent).toBe("Add step")
	await userEvent.keyboard("{Enter}")
	await expect.poll(focused).toBe("Step 1")
})

test("an ingredient offers its note once you write in the row", async () => {
	const screen = await harness.open(harness.recipes.soup)
	const note = screen.getByRole("textbox", { name: "Ingredient 1 note" })
	await expect.element(screen.getByLabelText("Ingredient 1", { exact: true })).toBeVisible()
	;(note.element() as HTMLElement).focus()
	expect(focused()).not.toBe("Ingredient 1 note")
	await screen.getByLabelText("Ingredient 1", { exact: true }).click()
	await note.fill("ripe")
	await screen.getByRole("button", { name: "Save" }).click()
	await expect.poll(() => harness.closed).toEqual(["closed"])
	const saved = harness.fake.db.get(harness.recipes.soup)?.ingredients as Array<{ notes?: string }>
	expect(saved[0]?.notes).toBe("ripe")
})

test("serves steps up from its count, and still takes a typed one", async () => {
	const screen = await harness.open(harness.recipes.stew)
	const serves = screen.getByLabelText("Serves", { exact: true })
	await expect.element(serves).toHaveValue(4)
	await screen.getByRole("button", { name: "More servings" }).click()
	await expect.element(serves).toHaveValue(5)
	await serves.fill("0")
	await expect
		.element(screen.getByRole("status"))
		.toHaveTextContent("Serves takes a whole number from 1 to 100")
	await expect.element(screen.getByRole("button", { name: "Save" })).toBeDisabled()
})

test("an ingredient without a name is not dropped: Save goes to it, and Cancel asks", async () => {
	const screen = await harness.open(harness.recipes.soup)
	const save = screen.getByRole("button", { name: "Save" })
	await screen.getByRole("button", { name: "Add ingredient" }).click()
	await expect.poll(focused).toBe("Ingredient 4")
	await expect.element(save).toBeDisabled()
	await screen.getByLabelText("Ingredient 4 amount").fill("200 g")
	const name = screen.getByLabelText("Ingredient 4", { exact: true })
	await expect.element(name).toHaveAttribute("aria-invalid", "true")
	await save.click()
	await expect.poll(focused).toBe("Ingredient 4")
	expect(harness.closed).toEqual([])

	await screen.getByRole("button", { name: "Cancel" }).click()
	const ask = page.getByRole("alertdialog", { name: "Discard changes?" })
	await ask.getByRole("button", { name: "Cancel" }).click()
	await name.fill("Basil")
	await expect.element(name).not.toHaveAttribute("aria-invalid")
	await save.click()
	await expect.poll(() => harness.closed).toEqual(["closed"])
	const saved = harness.fake.db.get(harness.recipes.soup)?.ingredients as Array<{ name: string }>
	expect(saved[3]).toMatchObject({ name: "Basil", amount: 200, unit: "g" })
})

test("while a save is on its way nothing can be discarded, and it leaves once", async () => {
	const screen = await harness.open(harness.recipes.stew)
	await screen.getByLabelText("Title").fill("Chickpea stew")
	const release = harness.fake.hold()
	await screen.getByRole("button", { name: "Save" }).click()
	await expect.element(screen.getByRole("button", { name: "Cancel" })).toBeDisabled()
	;(screen.getByLabelText("Title").element() as HTMLElement).focus()
	await userEvent.keyboard("{Escape}")
	await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument()
	release()
	await expect.poll(() => harness.closed).toEqual(["closed"])
	expect(harness.fake.db.get(harness.recipes.stew)?.title).toBe("Chickpea stew")
})

test("a save that waits for the connection does not lock the person in", async () => {
	const screen = await harness.open(harness.recipes.stew)
	await screen.getByLabelText("Title").fill("Chickpea stew")
	const release = harness.fake.hold()
	await screen.getByRole("button", { name: "Save" }).click()
	const cancel = screen.getByRole("button", { name: "Cancel" })
	await expect.element(cancel).toBeDisabled()
	harness.fake.setConnection("disconnected")
	await expect.element(cancel, { timeout: 5000 }).toBeEnabled()
	await cancel.click()
	await expect.element(page.getByRole("alertdialog", { name: "Discard changes?" })).toBeVisible()
	release()
})

test("a save that fails keeps the edits and hands Cancel back", async () => {
	const screen = await harness.open(harness.recipes.stew)
	await screen.getByLabelText("Title").fill("Chickpea stew")
	harness.fake.failNext("recipes:update", new Error("Server Error"))
	await screen.getByRole("button", { name: "Save" }).click()
	await expect.poll(() => harness.acks.some((ack) => ack.kind === "failure")).toBe(true)
	await expect.element(screen.getByLabelText("Title")).toHaveValue("Chickpea stew")
	await screen.getByRole("button", { name: "Cancel" }).click()
	await expect.element(page.getByRole("alertdialog", { name: "Discard changes?" })).toBeVisible()
	expect(harness.closed).toEqual([])
})
