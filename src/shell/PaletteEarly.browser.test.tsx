// ⌘K before the palette's chunk has loaded: the keys typed meanwhile are the palette's first query,
// not text in the field behind it, and any close (Escape, ⌘K again, a load that failed) puts the
// focus back.
import "@/design-system/styles/app.css"
import { StrictMode } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { PaletteEarly, takeEarlyQuery, takeEarlyReturn } from "./PaletteEarly"
import { shellUi } from "./ui-store"

afterEach(() => shellUi.reset())

// StrictMode, as the app renders: a ref attached twice must still remember the field before ⌘K.
function Page() {
	return (
		<StrictMode>
			<input aria-label="Item" />
			<PaletteEarly />
		</StrictMode>
	)
}

describe("the palette asked for early", () => {
	it("holds the typing for the palette and leaves the focused field alone", async () => {
		const screen = await render(<Page />)
		const item = screen.getByRole("textbox", { name: "Item" })
		await userEvent.click(item)
		shellUi.open("palette")
		await expect.element(screen.getByRole("textbox", { name: "Search and commands" })).toHaveFocus()
		await userEvent.keyboard("lib")
		expect(takeEarlyQuery()).toBe("lib")
		await expect.element(item).toHaveValue("")
		expect(takeEarlyReturn()).toBe(item.element())
	})

	it("closes on Escape and returns the focus", async () => {
		const screen = await render(<Page />)
		const item = screen.getByRole("textbox", { name: "Item" })
		await userEvent.click(item)
		shellUi.open("palette")
		await expect.element(screen.getByRole("textbox", { name: "Search and commands" })).toHaveFocus()
		await userEvent.keyboard("{Escape}")
		await expect
			.element(screen.getByRole("textbox", { name: "Search and commands" }))
			.not.toBeInTheDocument()
		await expect.element(item).toHaveFocus()
	})

	it("closed by ⌘K again (or anything else) before it loads, returns the focus too", async () => {
		const screen = await render(<Page />)
		const item = screen.getByRole("textbox", { name: "Item" })
		await userEvent.click(item)
		shellUi.open("palette")
		await expect.element(screen.getByRole("textbox", { name: "Search and commands" })).toHaveFocus()
		await userEvent.keyboard("li")
		// The shortcut toggles the palette through the store, not through the field.
		shellUi.close("palette")
		await expect
			.element(screen.getByRole("textbox", { name: "Search and commands" }))
			.not.toBeInTheDocument()
		await expect.element(item).toHaveFocus()
		// A palette opened later starts empty, with nothing left over from this one.
		expect(takeEarlyQuery()).toBe("")
		expect(takeEarlyReturn()).toBe(true)
	})
})
