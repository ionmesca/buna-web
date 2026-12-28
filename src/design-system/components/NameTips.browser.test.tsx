import "../styles/app.css"
import { afterEach, describe, expect, test, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { Drawer, DrawerContent, DrawerTitle } from "../primitives/drawer"
import { IconButton } from "./IconButton"
import { NameTips } from "./NameTips"

/** As the app's (src/actions/shortcuts.ts), which the design system may not import. */
const beforeEscape = (run: () => void) => {
	const onKey = (event: KeyboardEvent) => event.key === "Escape" && run()
	window.addEventListener("keydown", onKey, true)
	return () => window.removeEventListener("keydown", onKey, true)
}

const tip = () =>
	document.querySelector<HTMLElement>(
		"[data-slot=tooltip-content]:not([hidden], [data-ending-style])",
	)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const bar = async () => {
	const screen = await render(
		<div style={{ padding: 80 }}>
			<input aria-label="Before" />
			<IconButton icon="search" aria-label="Search" shortcut="mod+k" />
			<IconButton icon="filter" aria-label="Filters, 2 applied" />
			<p>Words</p>
			<NameTips beforeEscape={beforeEscape} />
		</div>,
	)
	// The real cursor reports what the new page put under it, once, a moment after it is drawn.
	await wait(150)
	return screen
}

const over = (element: Element, pointerType: string) =>
	element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType }))

describe("the names of icon-only buttons", () => {
	afterEach(() => userEvent.unhover(document.body))

	test("show after a short rest, not on the way past", async () => {
		const screen = await bar()
		over(screen.getByRole("button", { name: /Filters/ }).element(), "mouse")
		await wait(150)
		expect(tip()).toBeNull()
		await vi.waitFor(() => expect(tip()?.textContent).toBe("Filters"))
	})

	test("sit by their own button, and a neighbour's shows at once", async () => {
		const screen = await bar()
		const search = screen.getByRole("button", { name: "Search" }).element()
		const filters = screen.getByRole("button", { name: /Filters/ }).element()
		over(search, "mouse")
		await vi.waitFor(() => expect(tip()?.textContent).toMatch(/^Search(⌘K|Ctrl K)$/))
		over(filters, "mouse")
		await wait(60)
		expect(tip()?.textContent).toBe("Filters")
		await vi.waitFor(() => {
			const a = filters.getBoundingClientRect()
			const b = tip()?.getBoundingClientRect() as DOMRect
			expect(Math.abs(a.left + a.width / 2 - (b.left + b.width / 2))).toBeLessThan(2)
			expect(b.top).toBeGreaterThanOrEqual(a.bottom)
		})
	})

	test("show to keyboard focus, and Escape puts them away", async () => {
		const screen = await bar()
		await userEvent.click(screen.getByRole("textbox", { name: "Before" }))
		await userEvent.keyboard("{Tab}")
		await vi.waitFor(() => expect(tip()?.textContent).toContain("Search"))
		await userEvent.keyboard("{Escape}")
		await vi.waitFor(() => expect(tip()).toBeNull())
	})

	test("one Escape puts the name away and closes the sheet around its button", async () => {
		const screen = await render(
			<>
				<Drawer defaultOpen>
					<DrawerContent>
						<DrawerTitle>Notes</DrawerTitle>
						<IconButton icon="search" aria-label="Search" />
					</DrawerContent>
				</Drawer>
				<NameTips beforeEscape={beforeEscape} />
			</>,
		)
		await wait(150)
		over(screen.getByRole("button", { name: "Search" }).element(), "mouse")
		await vi.waitFor(() => expect(tip()?.textContent).toBe("Search"))
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByRole("dialog", { name: "Notes" })).not.toBeInTheDocument()
		expect(tip()).toBeNull()
	})

	test("show words that are cut short, and only then", async () => {
		const screen = await render(
			<div style={{ padding: 80 }}>
				{["Ana's", "The Montgomery-Smythes"].map((name) => (
					<button key={name} type="button" aria-label={`${name}, menu`} data-tip="cut">
						<span className="block w-24 truncate">{name}</span>
					</button>
				))}
				<NameTips beforeEscape={beforeEscape} />
			</div>,
		)
		await wait(150)
		over(screen.getByRole("button", { name: /Ana's/ }).element(), "mouse")
		await wait(700)
		expect(tip()).toBeNull()
		over(screen.getByRole("button", { name: /Smythes/ }).element(), "mouse")
		await vi.waitFor(() => expect(tip()?.textContent).toBe("The Montgomery-Smythes"))
	})

	test("never show to a finger", async () => {
		const screen = await bar()
		over(screen.getByRole("button", { name: /Filters/ }).element(), "touch")
		await wait(700)
		expect(tip()).toBeNull()
	})

	test("go on a press and stay away while the pointer stays", async () => {
		const screen = await bar()
		const filters = screen.getByRole("button", { name: /Filters/ })
		await userEvent.hover(filters)
		await vi.waitFor(() => expect(tip()).not.toBeNull())
		await userEvent.click(filters)
		await vi.waitFor(() => expect(tip()).toBeNull())
		await wait(600)
		expect(tip()).toBeNull()
	})
})
