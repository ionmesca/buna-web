// The sheet's desktop popover from the keyboard: a small picker opened by the caller's own button
// (no DrawerTrigger) keeps Tab and Shift+Tab inside it, and Esc hands focus back to that button.
import "../styles/app.css"
import { useState } from "react"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { Button } from "./button"
import { Drawer, DrawerContent, DrawerHeader, DrawerSection, DrawerTitle } from "./drawer"

afterEach(() => page.viewport(414, 896))

function GroupBy() {
	const [open, setOpen] = useState(false)
	return (
		<>
			<button type="button">Before</button>
			<Button onClick={() => setOpen(true)}>Group by</Button>
			<button type="button">After</button>
			<Drawer open={open} onOpenChange={setOpen} desktop="popover">
				<DrawerContent>
					<DrawerHeader>
						<DrawerTitle>Group by</DrawerTitle>
					</DrawerHeader>
					<DrawerSection>
						<Button variant="row">Aisle</Button>
						<Button variant="row">Recipe</Button>
					</DrawerSection>
				</DrawerContent>
			</Drawer>
		</>
	)
}

test("a desktop picker keeps Tab inside it and gives focus back to its button on Esc", async () => {
	await page.viewport(1280, 900)
	await render(<GroupBy />)
	const opener = page.getByRole("button", { name: "Group by" })
	;(opener.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	const picker = page.getByRole("dialog", { name: "Group by" })
	await expect.element(picker).toBeVisible()
	expect(picker.element().getAttribute("data-shape")).toBe("popover")

	const inside = () => picker.element().contains(document.activeElement)
	await expect.poll(inside).toBe(true)
	// Past the last row Tab lands on the sheet's edge, which hands it back a frame later.
	for (let step = 0; step < 4; step += 1) {
		await userEvent.keyboard("{Tab}")
		await expect.poll(inside).toBe(true)
	}
	for (let step = 0; step < 4; step += 1) {
		await userEvent.keyboard("{Shift>}{Tab}{/Shift}")
		await expect.poll(inside).toBe(true)
	}

	await userEvent.keyboard("{Escape}")
	await expect.element(picker).not.toBeInTheDocument()
	await expect.element(opener).toHaveFocus()
})
