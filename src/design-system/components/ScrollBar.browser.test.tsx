// The desktop's scroll bar: out of the way at rest, there while its neighbour scrolls or the mouse is
// near the edge, and a drag moves the page. A scroller inside another calls only its own.
import "../styles/app.css"
import { beforeEach, describe, expect, test } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ScrollBar } from "./ScrollBar"

function Page({
	rows = 40,
	inner = false,
	away = false,
}: {
	rows?: number
	inner?: boolean
	away?: boolean
}) {
	return (
		<div style={{ display: "flex", width: 300, height: 400 }}>
			<div id="page" style={{ flex: 1, overflowY: "auto" }}>
				{away ? (
					<div inert style={{ display: "none" }}>
						<div data-slot="detail">a page left for another, its pane still open</div>
					</div>
				) : null}
				{inner ? (
					<div data-slot="detail" style={{ position: "sticky", top: 0, marginLeft: 150 }}>
						<div id="inner" style={{ height: 400, overflowY: "auto" }}>
							<div style={{ height: 900 }}>inner</div>
						</div>
						<ScrollBar along="column" />
					</div>
				) : null}
				<input aria-label="Field" />
				{Array.from({ length: rows }, (_, i) => `Row ${i + 1}`).map((row) => (
					<div key={row} style={{ height: 40 }}>
						{row}
					</div>
				))}
			</div>
			<ScrollBar />
		</div>
	)
}

const el = (id: string) => document.getElementById(id) as HTMLElement
const lane = (id: string) => el(id).nextElementSibling?.firstElementChild as HTMLElement
const thumb = (id: string) => lane(id).firstElementChild as HTMLElement
const shown = (id: string) => lane(id).hasAttribute("data-shown")
const point = (id: string, type: string, x: number, y: number) =>
	el(id).dispatchEvent(
		new PointerEvent(type, { bubbles: true, pointerType: "mouse", clientX: x, clientY: y }),
	)

/** The mouse comes to the scroller's end edge, and its bar comes. */
async function call(id: string) {
	const { right, top } = el(id).getBoundingClientRect()
	point(id, "pointermove", right - 10, top + 100)
	await expect.poll(() => shown(id)).toBe(true)
}
const atEnd = (id: string) =>
	Math.abs(el(id).scrollHeight - el(id).clientHeight - el(id).scrollTop) < 2

describe("ScrollBar", () => {
	// One browser serves every file, and its mouse stays where the last test left it. On the
	// thumb's own place it would hold the bar open, as it should, so each test starts with it away.
	beforeEach(async () => {
		await userEvent.hover(document.documentElement, { position: { x: 1, y: 1 } })
	})

	test("takes no room, and the system's bar is gone", async () => {
		await render(<Page />)
		expect(el("page").clientWidth).toBe(300)
		expect(getComputedStyle(el("page")).scrollbarWidth).toBe("none")
	})

	test("shows on a scroll, stands where the page does, then goes", async () => {
		await render(<Page />)
		expect(shown("page")).toBe(false)
		el("page").scrollTop = 5000
		await expect.poll(() => shown("page")).toBe(true)
		const bar = thumb("page").getBoundingClientRect()
		expect(atEnd("page")).toBe(true)
		expect(Math.abs(bar.bottom - el("page").getBoundingClientRect().bottom)).toBeLessThan(1)
		await expect.poll(() => shown("page"), { timeout: 3000 }).toBe(false)
		// Gone for good, not for the one frame before it is placed again.
		await new Promise((done) => setTimeout(done, 200))
		expect(shown("page")).toBe(false)
	})

	test("comes when the mouse nears the edge, not in the middle of the page", async () => {
		await render(<Page />)
		const { left, right, top } = el("page").getBoundingClientRect()
		point("page", "pointermove", left + 100, top + 100)
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
		expect(shown("page")).toBe(false)
		point("page", "pointermove", right - 10, top + 100)
		await expect.poll(() => shown("page")).toBe(true)
	})

	test("a page that fits has none", async () => {
		await render(<Page rows={3} />)
		const { right, top } = el("page").getBoundingClientRect()
		point("page", "pointermove", right - 10, top + 20)
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
		expect(shown("page")).toBe(false)
	})

	test("a drag moves the page as far as the thumb goes, and leaves the focus alone", async () => {
		await render(<Page />)
		const field = document.querySelector("input")
		field?.focus()
		await call("page")
		await userEvent.dragAndDrop(thumb("page"), el("page"), {
			sourcePosition: { x: 8, y: 20 },
			targetPosition: { x: 290, y: 395 },
		})
		expect(atEnd("page")).toBe(true)
		expect(document.activeElement).toBe(field)
		expect(lane("page").hasAttribute("data-dragging")).toBe(false)
	})

	test("a wheel over the thumb still turns the page", async () => {
		await render(<Page />)
		await call("page")
		await userEvent.hover(thumb("page"))
		await userEvent.wheel(thumb("page"), { delta: { y: 120 } })
		await expect.poll(() => el("page").scrollTop).toBe(120)
	})

	test("follows a page that grows while it shows, and goes when the page fits", async () => {
		const screen = await render(<Page />)
		await call("page")
		await userEvent.hover(thumb("page"))
		const before = thumb("page").offsetHeight
		await screen.rerender(<Page rows={120} />)
		await expect.poll(() => thumb("page").offsetHeight).toBeLessThan(before)
		await screen.rerender(<Page rows={2} />)
		await expect.poll(() => shown("page")).toBe(false)
	})

	test("a pane in the page keeps the edge: its thumb drags the pane, and the page's stands beside it", async () => {
		await render(<Page inner />)
		await call("inner")
		await userEvent.hover(thumb("inner"))
		expect(shown("page")).toBe(false)
		await userEvent.dragAndDrop(thumb("inner"), el("inner"), {
			sourcePosition: { x: 8, y: 20 },
			targetPosition: { x: 140, y: 395 },
		})
		expect(atEnd("inner")).toBe(true)
		expect(el("page").scrollTop).toBe(0)
		el("page").scrollTop = 40
		await expect.poll(() => shown("page")).toBe(true)
		const pane = el("inner").getBoundingClientRect()
		expect(thumb("page").getBoundingClientRect().right).toBeLessThanOrEqual(pane.left)
	})

	test("a pane in a page put away doesn't move the bar off its edge", async () => {
		await render(<Page away />)
		el("page").scrollTop = 40
		await expect.poll(() => shown("page")).toBe(true)
		const edge = el("page").getBoundingClientRect().right
		expect(thumb("page").getBoundingClientRect().right).toBeGreaterThan(edge - 4)
	})
})
