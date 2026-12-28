// The sheet's desktop popover from the keyboard: a small picker opened by the caller's own button
// (no DrawerTrigger) keeps Tab and Shift+Tab inside it, and Esc hands focus back to that button. And a sheet
// of any shape stays the one it is when the window changes under it.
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

function Note() {
	const [open, setOpen] = useState(false)
	return (
		<>
			<Button onClick={() => setOpen(true)}>Write</Button>
			<Drawer open={open} onOpenChange={setOpen}>
				<DrawerContent>
					<DrawerHeader>
						<DrawerTitle>Note</DrawerTitle>
					</DrawerHeader>
					<textarea aria-label="Your note" />
				</DrawerContent>
			</Drawer>
		</>
	)
}

const upright = () => page.viewport(402, 874)
const onItsSide = () => page.viewport(874, 402)
const shape = () => page.getByRole("dialog").element().getAttribute("data-shape")
/** The room over the ✕, which a sheet with a grabber has from that. */
const overClose = () => {
	const sheet = page.getByRole("dialog").element().getBoundingClientRect()
	return (
		page.getByRole("button", { name: "Close" }).element().getBoundingClientRect().top - sheet.top
	)
}

test.each([
	["drawer", upright, onItsSide, "dialog"],
	["dialog", onItsSide, upright, "drawer"],
] as const)(
	"a turn of the phone leaves an open %s as it is, with what is typed in it; the next one fits",
	async (first, from, to, next) => {
		await from()
		await render(<Note />)
		const write = page.getByRole("button", { name: "Write" })
		const field = page.getByRole("textbox", { name: "Your note" })
		await write.click()
		await userEvent.fill(field, "Less salt")
		expect(shape()).toBe(first)
		await expect.poll(overClose).toBeGreaterThanOrEqual(12)
		const room = overClose()
		for (const turn of [to, from, to]) {
			await turn()
			await expect.element(field).toHaveValue("Less salt")
			await expect.element(field).toHaveFocus()
			await expect.element(field).toBeInViewport({ ratio: 1 })
			expect(shape()).toBe(first)
			expect(overClose()).toBeCloseTo(room, 0)
		}
		await userEvent.keyboard("{Escape}")
		await expect.element(field).not.toBeInTheDocument()
		await write.click()
		await expect.element(field).toBeVisible()
		expect(shape()).toBe(next)
	},
)
