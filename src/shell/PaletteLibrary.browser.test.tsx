// ⌘K finds the household's own recipes and collections once something is typed, and opens the one
// picked with the keyboard.
import "@/design-system/styles/app.css"
import { afterEach, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createLibraryApp } from "../../fixtures/household/library-app"
import { CommandPalette } from "./CommandPalette"
import { shellUi } from "./ui-store"

afterEach(() => shellUi.reset())

async function open() {
	const app = createLibraryApp({ extra: 60 })
	const screen = await render(
		<app.Providers>
			<CommandPalette />
		</app.Providers>,
	)
	shellUi.open("palette")
	const field = screen.getByRole("combobox")
	await expect.element(field).toHaveFocus()
	return { app, screen, field }
}

it("finds a recipe by its name and opens it with Enter", async () => {
	const { app, screen } = await open()
	expect(screen.getByRole("option", { name: "Greek salad" }).elements()).toHaveLength(0)
	await userEvent.keyboard("greek")
	await expect.element(screen.getByRole("option", { name: "Greek salad" })).toBeVisible()
	await expect
		.element(screen.getByRole("option", { name: "Greek salad" }))
		.toHaveAttribute("aria-selected", "true")
	await userEvent.keyboard("{Enter}")
	await expect
		.poll(() => app.navigations)
		.toEqual([`/recipes/${app.library?.recipes["Greek salad"]}`])
	await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument()
})

it("finds a recipe from the Library's later pages, and a collection", async () => {
	const { app, screen, field } = await open()
	await userEvent.keyboard("family recipe 1")
	await expect
		.element(screen.getByRole("option", { name: "Family recipe 1", exact: true }))
		.toBeInTheDocument()
	await userEvent.fill(field, "weeknight")
	await screen.getByRole("option", { name: "Weeknight favourites" }).click()
	await expect.poll(() => app.navigations[0]).toMatch(/^\/library\/collections\//)
})

it("says when nothing goes by that name", async () => {
	const { screen } = await open()
	await userEvent.keyboard("zzz")
	await expect.element(screen.getByText("No matches")).toBeVisible()
})

it("says the Library could not be read, never that nothing matches", async () => {
	const app = createLibraryApp({
		handlers: {
			"recipes:cards": () => {
				throw new Error("down")
			},
		},
	})
	const screen = await render(
		<app.Providers>
			<CommandPalette />
		</app.Providers>,
	)
	shellUi.open("palette")
	await expect.element(screen.getByRole("combobox")).toHaveFocus()
	await userEvent.keyboard("zzz")
	await expect.element(screen.getByText("Couldn't load your library")).toBeVisible()
	expect(screen.getByText("No matches").elements()).toHaveLength(0)
})
