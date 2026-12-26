// A sheet its parent mounts only while it is wanted still slides in and out, shows what it showed
// until it has left, and starts fresh when it is asked for again on its way out.
import "./styles/app.css"
import { useState } from "react"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ConfirmDialog } from "./components/ConfirmDialog"
import { ListMotion, listItem } from "./components/ListMotion"
import { HoldOpen, Outlive } from "./presence"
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
	// Heard, not sampled: on a busy machine the move can be over by the time render() resolves.
	let movedIn = false
	const heard = (event: Event) => {
		if ((event.target as Element).matches?.("[role=alertdialog]")) movedIn = true
	}
	document.addEventListener("transitionrun", heard, true)
	document.addEventListener("animationstart", heard, true)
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
	const popup = document.querySelector("[role=alertdialog]")
	await expect.poll(() => movedIn).toBe(true)
	await expect.poll(() => popup?.getAnimations().length).toBe(0)
	document.removeEventListener("transitionrun", heard, true)
	document.removeEventListener("animationstart", heard, true)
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

test.each([414, 1280])(
	"a second Enter while it leaves does nothing (%i px wide)",
	async (width) => {
		await page.viewport(width, 900)
		const answers: string[] = []
		function Asking() {
			const [on, setOn] = useState(false)
			return (
				<>
					<button type="button" onClick={() => setOn(true)}>
						Ask
					</button>
					<HoldOpen value={on}>
						{() => (
							<ConfirmDialog
								open
								onOpenChange={(open) => !open && setOn(false)}
								title="Archive soup?"
								description="It leaves your library."
								confirmLabel="Archive"
								onConfirm={() => answers.push("archived")}
							/>
						)}
					</HoldOpen>
				</>
			)
		}
		await render(<Asking />)
		click("Ask")
		const popup = () => document.querySelector("[role=alertdialog]")
		await expect.poll(() => popup()?.getAnimations().length).toBeGreaterThan(0)
		await expect.poll(() => popup()?.getAnimations().length).toBe(0)
		const archive = page.getByRole("button", { name: "Archive" }).element() as HTMLElement
		archive.focus()
		archive.click()
		await frame()
		expect(popup()?.hasAttribute("data-ending-style")).toBe(true)
		// What a second Enter does: the button keeps focus until the exit ends.
		archive.click()
		await expect.poll(popup).toBeNull()
		expect(answers).toEqual(["archived"])
	},
)

/** A row that asks before it goes, as a recipe card does. */
function Row({ onGone }: { onGone(): void }) {
	const [asking, setAsking] = useState(false)
	return (
		<>
			<button type="button" onClick={() => setAsking(true)}>
				Archive
			</button>
			<Outlive open={asking}>
				<ConfirmDialog
					open={asking}
					onOpenChange={setAsking}
					title="Archive this recipe?"
					confirmLabel="Yes"
					onConfirm={onGone}
				/>
			</Outlive>
		</>
	)
}

function Shelf() {
	const [there, setThere] = useState(true)
	return (
		<ListMotion order={there ? ["row"] : []}>
			{there ? (
				<div {...listItem("row")}>
					<Row onGone={() => setThere(false)} />
				</div>
			) : null}
		</ListMotion>
	)
}

test("a question whose answer removes its own row still moves out", async () => {
	await page.viewport(414, 896)
	const screen = await render(<Shelf />)
	await screen.getByRole("button", { name: "Archive" }).click()
	const question = () => document.querySelector("[role=alertdialog]")
	// In its place, not still waiting to move in: answered there, it has no way to go and never moves.
	await expect
		.poll(() => question()?.matches(":not([data-starting-style])") && question()?.getAnimations())
		.toEqual([])
	// Heard, not looked for: on a busy machine the move can be over before the next look.
	const moved = new Promise<void>((resolve) => {
		question()?.addEventListener("transitionrun", (event) => {
			if (event.target === event.currentTarget) resolve()
		})
	})
	click("Yes")
	await expect.element(screen.getByRole("button", { name: "Archive" })).not.toBeInTheDocument()
	await moved
	await expect.poll(question).toBeNull()
})
