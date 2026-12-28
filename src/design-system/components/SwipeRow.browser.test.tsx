// A finger swipes a row left to its action: open, act, act at once on a long swipe, and never take
// a tap, a scroll, a held finger or a mouse for a swipe.
import "../styles/app.css"
import { useState } from "react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { SwipeRow } from "./SwipeRow"

const onAction = vi.fn()
const onPress = vi.fn()

function Rows() {
	const [names] = useState(["Limes", "Garlic"])
	return (
		<ul>
			{names.map((name) => (
				<li key={name}>
					<SwipeRow action={{ label: `Remove ${name}`, icon: "delete", onAction }}>
						<button type="button" onClick={onPress} className="block h-15 w-full">
							{name}
						</button>
					</SwipeRow>
				</li>
			))}
		</ul>
	)
}

const row = (name = "Limes") => page.getByRole("button", { name, exact: true })
const action = (name = "Limes") => page.getByRole("button", { name: `Remove ${name}` })

function pointer(target: Element, type: string, x: number, y: number, pointerType: string) {
	const init = { bubbles: true, isPrimary: true, pointerId: 1, pointerType, clientX: x, clientY: y }
	target.dispatchEvent(new PointerEvent(type, init))
}
/** A finger down on the row, moved, and lifted; the browser's click follows a lift. */
function drag(name: string, dx: number, dy = 0, pointerType = "touch") {
	const target = row(name).element()
	const { right, top } = target.getBoundingClientRect()
	const [x, y] = [right - 20, top + 20]
	pointer(target, "pointerdown", x, y, pointerType)
	for (let i = 1; i <= 10; i++)
		pointer(target, "pointermove", x + (dx * i) / 10, y + (dy * i) / 10, pointerType)
	pointer(target, "pointerup", x + dx, y + dy, pointerType)
	;(target as HTMLElement).click()
}

beforeEach(async () => {
	onAction.mockReset()
	onPress.mockReset()
	// A made-up finger cannot be captured.
	vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {})
	await page.viewport(390, 844)
	await render(<Rows />)
})

afterEach(() => vi.restoreAllMocks())

test("a tap is the row's own, and no hidden button waits beside it", async () => {
	await row().click()
	expect(onPress).toHaveBeenCalledTimes(1)
	await expect.element(action()).not.toBeInTheDocument()
})

test("a swipe opens the action; it is not a tap, and pressing the action does it", async () => {
	drag("Limes", -90)
	expect(onPress).not.toHaveBeenCalled()
	await expect.element(action()).toBeInViewport({ ratio: 0.1 })
	expect(onAction).not.toHaveBeenCalled()
	await action().click({ position: { x: 20, y: 20 } })
	expect(onAction).toHaveBeenCalledTimes(1)
	// This one was refused (the row is still here), so the row goes back.
	await expect.element(action()).not.toBeInTheDocument()
})

test("a tap on an open row only closes it, and so does a press anywhere else", async () => {
	drag("Limes", -90)
	await expect.element(action()).toBeInViewport({ ratio: 0.1 })
	await row().click({ position: { x: 150, y: 20 } })
	expect(onPress).not.toHaveBeenCalled()
	await expect.element(action()).not.toBeInTheDocument()
	drag("Limes", -90)
	await expect.element(action()).toBeInViewport({ ratio: 0.1 })
	await row("Garlic").click()
	await expect.element(action()).not.toBeInTheDocument()
})

test("a long swipe does the action at once; a short one goes back", async () => {
	drag("Limes", -30)
	await expect.element(action()).not.toBeInTheDocument()
	expect(onAction).not.toHaveBeenCalled()
	drag("Limes", -300)
	expect(onAction).toHaveBeenCalledTimes(1)
})

test("while the action is under way the row waits as it was left; refused, it goes back", async () => {
	const answers: Array<() => void> = []
	onAction.mockImplementation(() => new Promise<void>((answer) => answers.push(answer)))
	const left = () => row().element().getBoundingClientRect().left
	drag("Limes", -300)
	const pulled = left()
	expect(pulled).toBeLessThan(-200)
	await new Promise((done) => setTimeout(done, 700))
	expect(left()).toBe(pulled)
	// Neither a tap nor another swipe does anything meanwhile.
	drag("Limes", -40)
	expect(left()).toBe(pulled)
	expect(onPress).not.toHaveBeenCalled()
	expect(onAction).toHaveBeenCalledTimes(1)
	answers[0]?.()
	await expect.poll(left).toBe(0)
	await expect.element(action()).not.toBeInTheDocument()
	await row().click()
	expect(onPress).toHaveBeenCalledTimes(1)
})

test("two fingers still zoom the page, and zoomed in a finger looks around instead", async () => {
	const touch = (node: Element | null): string[] =>
		node ? [getComputedStyle(node).touchAction, ...touch(node.parentElement)] : []
	for (const allowed of touch(row().element()))
		expect(allowed).toMatch(/auto|manipulation|pinch-zoom/)
	const view = window.visualViewport as VisualViewport
	vi.spyOn(view, "scale", "get").mockReturnValue(2)
	vi.spyOn(view, "width", "get").mockReturnValue(document.documentElement.clientWidth / 2)
	drag("Limes", -300)
	await expect.element(action()).not.toBeInTheDocument()
	expect(onAction).not.toHaveBeenCalled()
})

test.each([
	["a scroll", -20, 80, "touch"],
	["a swipe to the right", 90, 0, "touch"],
	["a mouse", -90, 0, "mouse"],
])("%s is not a swipe", async (_name, dx, dy, pointerType) => {
	drag("Limes", dx, dy, pointerType)
	await expect.element(action()).not.toBeInTheDocument()
	expect(onAction).not.toHaveBeenCalled()
})
