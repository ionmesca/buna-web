// A sheet its parent mounts only while it is wanted still slides in and out, shows what it showed
// until it has left, and starts fresh when it is asked for again on its way out.
import "./styles/app.css"
import { useState } from "react"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ConfirmDialog } from "./components/ConfirmDialog"
import { HoldOpen } from "./presence"
import { Drawer, DrawerContent, DrawerTitle } from "./primitives/drawer"

afterEach(() => page.viewport(414, 896))

function MealSheet({ meal, onClose }: { meal: string; onClose(): void }) {
	const [note, setNote] = useState("")
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent data-testid="sheet">
				<DrawerTitle>{meal}</DrawerTitle>
				<input aria-label="Note" value={note} onChange={(event) => setNote(event.target.value)} />
				<button type="button" onClick={onClose}>
					Keep
				</button>
			</DrawerContent>
		</Drawer>
	)
}

function Plan() {
	const [meal, setMeal] = useState<string | null>(null)
	return (
		<>
			<button type="button" onClick={() => setMeal("Soup")}>
				Open soup
			</button>
			<button type="button" data-testid="outside" onClick={() => setMeal("Stew")}>
				Open stew
			</button>
			<HoldOpen value={meal}>
				{(shown) => <MealSheet meal={shown} onClose={() => setMeal(null)} />}
			</HoldOpen>
		</>
	)
}

const sheet = () => document.querySelector<HTMLElement>("[data-testid=sheet]")
const click = (name: string) =>
	[...document.querySelectorAll("button")].find((b) => b.textContent === name)?.click()
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
/** How the sheet moves: the properties in transition right now. */
const moving = () =>
	(sheet()?.getAnimations() ?? []).map((a) => (a as CSSTransition).transitionProperty)

test.each([
	{ frameName: "phone", width: 414, moves: "transform" },
	{ frameName: "desktop", width: 1280, moves: "opacity" },
])("on a $frameName it moves in, and moves out with what it showed", async ({ width, moves }) => {
	await page.viewport(width, 900)
	await render(<Plan />)
	click("Open soup")
	await expect.poll(moving).toContain(moves)
	await expect.poll(() => moving().length).toBe(0)
	expect(sheet()?.textContent).toContain("Soup")

	click("Keep")
	await expect.poll(moving).toContain(moves)
	expect(sheet()?.textContent).toContain("Soup")
	await expect.poll(sheet).toBeNull()
})

test("asked for again on its way out, it is a new sheet", async () => {
	await render(<Plan />)
	click("Open soup")
	await expect.poll(moving).toContain("transform")
	await expect.poll(() => moving().length).toBe(0)
	await userEvent.fill(page.getByLabelText("Note"), "more salt")
	click("Keep")
	do await frame()
	while (!moving().includes("transform"))
	click("Open stew")
	await expect.poll(() => sheet()?.textContent).toContain("Stew")
	expect(sheet()?.querySelector("input")?.value).toBe("")
	await expect.poll(() => moving().length).toBe(0)
	expect(sheet()?.textContent).toContain("Stew")
})

test("a confirm mounted open by its parent moves in", async () => {
	await render(
		<ConfirmDialog
			open
			onOpenChange={() => undefined}
			title="Remove soup?"
			description="It leaves the plan."
			confirmLabel="Remove"
			onConfirm={() => undefined}
		/>,
	)
	const popup = page.getByRole("alertdialog", { name: "Remove soup?" })
	await expect.element(popup).toBeInTheDocument()
	await frame()
	await expect.poll(() => popup.element().getAnimations().length).toBe(0)
	await expect.element(popup).toBeVisible()
})

test("a value whose sheet never drew leaves nothing behind", async () => {
	function Unloaded() {
		const [on, setOn] = useState(true)
		return (
			<>
				<button type="button" onClick={() => setOn(false)}>
					Never mind
				</button>
				<HoldOpen value={on}>{() => <p>Loading</p>}</HoldOpen>
			</>
		)
	}
	await render(<Unloaded />)
	click("Never mind")
	await expect.element(page.getByText("Loading")).not.toBeInTheDocument()
})
