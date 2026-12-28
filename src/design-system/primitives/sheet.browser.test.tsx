// The one phone sheet under a real finger (Chromium touch events): a short drag springs back, a long
// one or a flick closes, a scrolled list scrolls before the sheet moves, and a confirm is the same
// sheet. The software keyboard never covers its main button. On desktop, two widths at one height.
import "../styles/app.css"
import { useState } from "react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { cdp, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ConfirmDialog } from "../components/ConfirmDialog"
import { InputDrawer, InputDrawerField } from "../components/InputDrawer"
import { Button } from "./button"
import { Drawer, DrawerContent, DrawerHeader, DrawerSection, DrawerTitle } from "./drawer"

interface Touches {
	send(method: string, params: Record<string, unknown>): Promise<unknown>
}
const devtools = () => cdp() as unknown as Touches

beforeEach(() => page.viewport(414, 896))
afterEach(() => page.viewport(414, 896))

const sheets = () => [...document.querySelectorAll<HTMLElement>("[data-shape]")]
const sheet = () => {
	const top = sheets().at(-1)
	if (!top) throw new Error("no sheet")
	return top
}
const top = () => Math.round(sheet().getBoundingClientRect().top)
const settled = async () => {
	await vi.waitFor(() => expect(sheets().length).toBeGreaterThan(0))
	// Drawn and in its place, then still for a few frames: a phone sheet waits hidden for the code that
	// moves it.
	let still = 0
	while (still < 4) {
		await new Promise(requestAnimationFrame)
		const moving =
			sheet().offsetHeight === 0 ||
			top() === 0 ||
			sheet().hasAttribute("data-starting-style") ||
			sheet().getAnimations().length > 0
		still = moving ? 0 : still + 1
	}
}

/** One finger from `from` down by `by` px in `ms`, in the test page's own coordinates. */
async function drag(from: { x: number; y: number }, by: number, ms: number) {
	const frame = window.frameElement?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, 0)
	const scale = frame.width / innerWidth
	let at = Date.now() / 1000
	const touch = (type: string, y?: number) =>
		devtools().send("Input.dispatchTouchEvent", {
			type,
			timestamp: at,
			touchPoints:
				y === undefined ? [] : [{ x: frame.x + from.x * scale, y: frame.y + (from.y + y) * scale }],
		})
	await touch("touchStart", 0)
	const steps = 6
	for (let i = 1; i <= steps; i += 1) {
		at += ms / steps / 1000
		await touch("touchMove", (by * i) / steps)
		if (ms > 300) await new Promise((resolve) => setTimeout(resolve, ms / steps))
	}
	const moved = sheets().length ? top() : null
	at += 0.008
	await touch("touchEnd")
	return moved
}

const onHeader = () => ({ x: 120, y: top() + 36 })

function List() {
	const [open, setOpen] = useState(true)
	return (
		<Drawer open={open} onOpenChange={setOpen}>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>Recipes</DrawerTitle>
				</DrawerHeader>
				<DrawerSection className="shrink-0">
					{Array.from({ length: 40 }, (_, i) => `Recipe ${i + 1}`).map((name) => (
						<Button key={name} variant="row">
							{name}
						</Button>
					))}
				</DrawerSection>
			</DrawerContent>
		</Drawer>
	)
}

test("a slow drag follows the finger and springs back; a flick closes", async () => {
	await render(<List />)
	await settled()
	const rest = top()
	const moved = await drag(onHeader(), 90, 900)
	expect(moved).toBeGreaterThan(rest + 50)
	await vi.waitFor(() => expect(top()).toBe(rest))
	await drag(onHeader(), 120, 80)
	await vi.waitFor(() => expect(sheets()).toHaveLength(0))
})

test("a scrolled list scrolls under the finger, while its header still moves the sheet", async () => {
	await render(<List />)
	await settled()
	const rest = top()
	const body = sheet().querySelector("[data-slot=drawer-body]") as HTMLElement
	body.scrollTop = 600
	await drag({ x: 200, y: rest + 300 }, 200, 80)
	expect(top()).toBe(rest)
	await vi.waitFor(() => expect(body.scrollTop).toBeLessThan(600))
	body.scrollTop = 600
	await drag(onHeader(), 120, 80)
	await vi.waitFor(() => expect(sheets()).toHaveLength(0))
})

test("a confirm is the same sheet: flush with the bottom, and a flick is a no", async () => {
	const confirmed = vi.fn()
	function Ask() {
		const [open, setOpen] = useState(true)
		return (
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title="Remove soup?"
				description="It leaves the plan."
				confirmLabel="Remove"
				onConfirm={confirmed}
			/>
		)
	}
	await render(<Ask />)
	await settled()
	const box = sheet().getBoundingClientRect()
	expect([box.left, box.right, box.bottom]).toEqual([0, innerWidth, innerHeight])
	await drag(onHeader(), 100, 80)
	await vi.waitFor(() => expect(sheets()).toHaveLength(0))
	expect(confirmed).not.toHaveBeenCalled()
})

test("a sheet that refuses to close comes back after a flick", async () => {
	const asked = vi.fn()
	await render(
		<Drawer open onOpenChange={asked}>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>Review recipe</DrawerTitle>
				</DrawerHeader>
				<p className="h-60">Unsaved edits</p>
			</DrawerContent>
		</Drawer>,
	)
	await settled()
	const rest = top()
	await drag(onHeader(), 140, 80)
	await vi.waitFor(() => expect(asked).toHaveBeenCalled())
	await vi.waitFor(() => expect(top()).toBe(rest))
	await vi.waitFor(() => expect(getComputedStyle(sheet()).pointerEvents).toBe("auto"))
})

test("on an iPhone, a tap on the field the sheet opened on brings the keyboard, not a scroll of the page", async () => {
	const phone = vi.spyOn(navigator, "platform", "get").mockReturnValue("iPhone")
	try {
		await render(
			<InputDrawer
				onOpenChange={() => undefined}
				title="Add item"
				fields={<InputDrawerField label="Item" value="Lemons" onValueChange={() => undefined} />}
				action="Add"
				ready
				onSubmit={() => undefined}
			/>,
		)
		await settled()
		const field = page.getByLabelText("Item")
		const input = field.element() as HTMLInputElement
		input.setSelectionRange(0, 0)
		await expect.element(field).toHaveFocus()
		// iOS brings the keyboard for a focus made inside the tap; `preventScroll` leaves the page alone.
		const focus = vi.spyOn(field.element() as HTMLInputElement, "focus")
		const box = field.element().getBoundingClientRect()
		await drag({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, 0, 30)
		await vi.waitFor(() => expect(focus).toHaveBeenCalledWith({ preventScroll: true }))
		// Typing carries on after the words already there.
		expect(input.selectionStart).toBe(6)
		await expect.element(field).toHaveFocus()
	} finally {
		phone.mockRestore()
	}
})

test("the software keyboard lifts the form: its button stays in sight", async () => {
	const viewport = window.visualViewport
	if (!viewport) throw new Error("no visual viewport")
	const keyboardTop = innerHeight - 340
	await render(
		<InputDrawer
			onOpenChange={() => undefined}
			title="Add item"
			fields={<InputDrawerField label="Item" value="Lemons" onValueChange={() => undefined} />}
			action="Add"
			ready
			onSubmit={() => undefined}
		/>,
	)
	await settled()
	await expect.element(page.getByLabelText("Item")).toHaveFocus()
	Object.defineProperty(viewport, "height", { configurable: true, value: keyboardTop })
	try {
		viewport.dispatchEvent(new Event("resize"))
		const button = page.getByRole("button", { name: "Add" }).element()
		await vi.waitFor(() =>
			expect(button.getBoundingClientRect().bottom).toBeLessThanOrEqual(keyboardTop),
		)
	} finally {
		Reflect.deleteProperty(viewport, "height")
	}
})

test("over the keyboard, a form with other ways out still shows its whole field", async () => {
	// An iPhone's Safari: what is left of the page over its keyboard.
	await page.viewport(402, 740)
	const viewport = window.visualViewport
	if (!viewport) throw new Error("no visual viewport")
	const ways = ["Snap or attach", "Paste many at once", "No link? Tell it to me"]
	await render(
		<InputDrawer
			onOpenChange={() => undefined}
			title="Import recipe"
			description="Instagram, TikTok, YouTube or any recipe site."
			fields={<InputDrawerField label="Link" value="" onValueChange={() => undefined} />}
			action="Import"
			ready={false}
			onSubmit={() => undefined}
			more={ways.map((way) => (
				<Button key={way} variant="quiet">
					{way}
				</Button>
			))}
		/>,
	)
	await settled()
	Object.defineProperty(viewport, "height", { configurable: true, value: 404 })
	try {
		viewport.dispatchEvent(new Event("resize"))
		const body = document.querySelector("[data-slot=drawer-body]") as HTMLElement
		await vi.waitFor(() => {
			expect(sheet().getBoundingClientRect().bottom).toBeLessThanOrEqual(404)
			expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight)
		})
		// The ways out stay in reach, side by side, each with all its words.
		const buttons = ways.map((name) => page.getByRole("button", { name }).element())
		const boxes = buttons.map((button) => button.getBoundingClientRect())
		expect(new Set(boxes.map((box) => box.top)).size).toBe(1)
		expect(boxes[0]?.bottom).toBeLessThanOrEqual(404)
		expect(boxes[2]?.right).toBeLessThanOrEqual(402)
		for (const button of buttons) expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth)
	} finally {
		Reflect.deleteProperty(viewport, "height")
	}
})

function AddItem({ onAdd }: { onAdd(item: string): void }) {
	const [item, setItem] = useState("")
	const [amount, setAmount] = useState("")
	return (
		<InputDrawer
			onOpenChange={() => undefined}
			title="Add item"
			fields={
				<>
					<InputDrawerField label="Item" value={item} onValueChange={setItem} />
					<InputDrawerField label="Amount" value={amount} onValueChange={setAmount} />
				</>
			}
			action="Add"
			ready={item !== ""}
			onSubmit={() => onAdd(`${amount} ${item}`)}
		/>
	)
}

test("Enter sends a form of several fields once it is ready, and nothing before", async () => {
	const added: string[] = []
	await render(<AddItem onAdd={(item) => added.push(item)} />)
	await userEvent.type(page.getByLabelText("Amount"), "2{Enter}")
	expect(added).toEqual([])
	await userEvent.type(page.getByLabelText("Item"), "Lemons{Enter}")
	expect(added).toEqual(["2 Lemons"])
})

test("desktop dialogs open at one height, in two widths", async () => {
	await page.viewport(1280, 900)
	const boxOf = async (size: "narrow" | "wide") => {
		const screen = await render(
			<Drawer open>
				<DrawerContent size={size}>
					<DrawerHeader>
						<DrawerTitle>Add</DrawerTitle>
					</DrawerHeader>
				</DrawerContent>
			</Drawer>,
		)
		await settled()
		const box = { top: sheet().offsetTop, width: sheet().offsetWidth }
		await screen.unmount()
		return box
	}
	expect(await boxOf("narrow")).toEqual({ top: 108, width: 448 })
	expect(await boxOf("wide")).toEqual({ top: 108, width: 560 })
})

test("Page Down and the arrows scroll a desktop dialog taller than its window as soon as it opens", async () => {
	await page.viewport(1200, 320)
	await render(<List />)
	await settled()
	const body = sheet().querySelector("[data-slot=drawer-body]") as HTMLElement
	expect(getComputedStyle(document.activeElement as Element).outlineStyle).toBe("none")
	// The arrow's scroll glides. A Page Down pressed before it rests can be dropped, and on a busy Mac even one
	// pressed as it rests (Chromium): it is pressed again until the page moves.
	const rested = new Promise((done) => body.addEventListener("scrollend", done, { once: true }))
	await userEvent.keyboard("{ArrowDown}")
	await rested
	const afterArrow = body.scrollTop
	expect(afterArrow).toBeGreaterThan(0)
	const pageDown = async () => {
		if (body.scrollTop === afterArrow) await userEvent.keyboard("{PageDown}")
		return body.scrollTop
	}
	await expect.poll(pageDown, { interval: 250 }).toBeGreaterThan(afterArrow + 100)
})

for (const [frame, width] of [
	["phone", 414],
	["desktop", 1280],
] as const)
	test(`the second tap of a double tap on a sheet's row never reaches the page (${frame})`, async () => {
		await page.viewport(width, 896)
		const pressedBehind = vi.fn()
		function Behind() {
			const [open, setOpen] = useState(true)
			return (
				<>
					<button type="button" className="fixed inset-0" onClick={pressedBehind}>
						Page behind
					</button>
					<Drawer open={open} onOpenChange={setOpen}>
						<DrawerContent>
							<DrawerHeader>
								<DrawerTitle>Swap this meal</DrawerTitle>
							</DrawerHeader>
							<Button variant="row" onClick={() => setOpen(false)}>
								Lentil soup
							</Button>
						</DrawerContent>
					</Drawer>
				</>
			)
		}
		await render(<Behind />)
		await settled()
		await userEvent.dblClick(page.getByRole("button", { name: "Lentil soup" }))
		await vi.waitFor(() => expect(sheets()).toHaveLength(0))
		expect(pressedBehind).not.toHaveBeenCalled()
		// Gone, it blocks nothing.
		await userEvent.click(page.getByRole("button", { name: "Page behind" }))
		expect(pressedBehind).toHaveBeenCalledTimes(1)
	})
