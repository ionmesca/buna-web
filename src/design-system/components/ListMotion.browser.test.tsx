// The one motion of a list: nothing moves on the first paint, a row that left is gone for the
// keyboard and a screen reader at once while its picture folds away, its neighbours slide, undo in
// the middle turns it round, and focus goes to the row that took its place.
import "../styles/app.css"
import { useState } from "react"
import { flushSync } from "react-dom"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ListMotion, listCard, listItem } from "./ListMotion"

let change: (next: { rows?: string[]; scope?: string }) => void

function List({ start, height = 40 }: { start: string[]; height?: number }) {
	const [state, setState] = useState<{ rows: string[]; scope?: string }>({ rows: start })
	change = (next) => flushSync(() => setState((now) => ({ ...now, ...next })))
	return (
		<ListMotion order={state.rows} scope={state.scope}>
			{state.rows.map((row) => (
				<div key={row} {...listItem(row)} data-testid={row} style={{ height }}>
					{row.startsWith("#") ? (
						<h2>{row}</h2>
					) : (
						<button
							type="button"
							onClick={() => change({ rows: state.rows.filter((other) => other !== row) })}
						>
							{row}
						</button>
					)}
				</div>
			))}
		</ListMotion>
	)
}

const ROWS = ["#one", "a", "b", "c", "#two", "d"]
const row = (key: string) => document.querySelector<HTMLElement>(`[data-list-item="${key}"]`)
const top = (key: string) => row(key)?.getBoundingClientRect().top ?? Number.NaN
const leaving = () => document.querySelector<HTMLElement>("[data-list-leaving]")
const moving = () => document.getAnimations().filter((a) => !(a instanceof CSSTransition))
/** Freezes every running move a third of the way through. */
const holdAll = () => {
	for (const animation of moving()) {
		animation.pause()
		animation.currentTime = 120
	}
}
const settled = () =>
	expect.poll(() => moving().length + (leaving()?.childElementCount ?? 0)).toBe(0)
const without = (...gone: string[]) => ROWS.filter((key) => !gone.includes(key))

beforeEach(() => page.viewport(414, 896))
afterEach(() => vi.restoreAllMocks())

test("the first paint is still, and so is a render that changes nothing", async () => {
	await render(<List start={ROWS} />)
	expect(moving()).toHaveLength(0)
	change({ rows: [...ROWS] })
	expect(moving()).toHaveLength(0)
})

test("a removed row is out of the list at once and folds away while the next ones close up", async () => {
	const screen = await render(<List start={ROWS} />)
	const before = top("c")
	change({ rows: without("b") })
	expect(row("b")).toBeNull()
	holdAll()
	await expect.element(screen.getByRole("button", { name: "b" })).not.toBeInTheDocument()
	expect(leaving()?.textContent).toBe("b")
	expect(leaving()?.closest("[aria-hidden=true]")).not.toBeNull()
	// Under way: neither where it was nor where it is going.
	expect(top("c")).toBeLessThan(before)
	expect(top("c")).toBeGreaterThan(before - 40)
	expect(top("a")).toBe(top("#one") + 40)
	for (const animation of moving()) animation.play()
	await settled()
	expect(top("c")).toBe(before - 40)
})

test("undo in the middle turns the row round from where it is", async () => {
	await render(<List start={ROWS} />)
	const home = top("c")
	change({ rows: without("b") })
	expect(row("b")).toBeNull()
	holdAll()
	const midway = top("c")
	change({ rows: ROWS })
	expect(row("b")).not.toBeNull()
	expect(leaving()?.childElementCount).toBe(0)
	// No jump: the next row goes back from the place it had reached.
	expect(Math.abs(top("c") - midway)).toBeLessThan(2)
	await settled()
	expect(top("c")).toBe(home)
})

test("a second removal while the first is still leaving", async () => {
	await render(<List start={ROWS} />)
	const home = top("d")
	change({ rows: without("a") })
	expect(row("a")).toBeNull()
	holdAll()
	const midway = top("d")
	change({ rows: without("a", "b") })
	expect(row("b")).toBeNull()
	expect(leaving()?.childElementCount).toBe(2)
	expect(Math.abs(top("d") - midway)).toBeLessThan(2)
	await settled()
	expect(top("d")).toBe(home - 80)
})

test("a row that moves to another section crosses over; the headings keep their place in line", async () => {
	await render(<List start={ROWS} />)
	change({ rows: ["#one", "b", "c", "#two", "d", "a"] })
	expect(row("a")?.dataset.listMoving).toBe("")
	expect(row("#two")?.dataset.listMoving).toBeUndefined()
	await settled()
	// Cleared by the move's finish event, which comes a moment after the move itself ends.
	await expect.poll(() => row("a")?.dataset.listMoving).toBeUndefined()
	expect(top("a")).toBe(top("d") + 40)
})

test("another question is another list: it shows at once", async () => {
	await render(<List start={ROWS} />)
	change({ rows: ["d"], scope: "lentils" })
	expect(row("a")).toBeNull()
	expect(moving()).toHaveLength(0)
	expect(leaving()?.childElementCount).toBe(0)
})

test("a change nobody can see plays nothing", async () => {
	const long = Array.from({ length: 80 }, (_, i) => `r${i}`)
	await render(<List start={long} />)
	change({ rows: long.slice(0, 70) })
	expect(row("r75")).toBeNull()
	expect(moving()).toHaveLength(0)
	// A change in sight animates the rows in sight, not the whole list.
	change({ rows: long.slice(1, 70) })
	expect(row("r0")).toBeNull()
	expect(moving().length).toBeGreaterThan(10)
	expect(moving().length).toBeLessThan(30)
})

test("two parts under one name are an error while developing", async () => {
	const reported = vi.spyOn(window, "reportError").mockImplementation(() => {})
	await render(<List start={ROWS} />)
	change({ rows: without("b") })
	expect(reported).not.toHaveBeenCalled()
	document.querySelector("[data-testid=c]")?.setAttribute("data-list-item", "a")
	change({ rows: ROWS })
	expect(String(reported.mock.calls[0]?.[0])).toContain('two parts are named "a"')
})

test("with reduced motion a row that arrives fades, and nothing slides or folds", async () => {
	const real = window.matchMedia.bind(window)
	vi.spyOn(window, "matchMedia").mockImplementation((query) =>
		query.includes("reduced-motion")
			? ({ ...real(query), matches: true } as MediaQueryList)
			: real(query),
	)
	await render(<List start={ROWS} />)
	change({ rows: without("b") })
	expect(row("b")).toBeNull()
	expect(moving()).toHaveLength(0)
	change({ rows: ROWS })
	expect(row("b")).not.toBeNull()
	expect(moving().map((a) => (a.effect as KeyframeEffect).target)).toEqual([row("b")])
})

describe("a grid", () => {
	function Grid({ start, height = () => 40 }: { start: string[]; height?(key: string): number }) {
		const [rows, setRows] = useState(start)
		change = (next) => flushSync(() => setRows(next.rows ?? []))
		return (
			<ListMotion order={rows} layout="grid">
				<ul className="grid grid-cols-2">
					{rows.map((key) => (
						<li key={key} {...listItem(key)} style={{ minHeight: height(key) }}>
							{key}
						</li>
					))}
				</ul>
			</ListMotion>
		)
	}
	const left = (key: string) => row(key)?.getBoundingClientRect().left ?? Number.NaN

	test("a card slides along its row; one that goes on to the next row fades across", async () => {
		await render(<Grid start={["a", "b", "c"]} />)
		const [at, second] = [left("a"), top("c")]
		change({ rows: ["new", "a", "b", "c"] })
		holdAll()
		// a goes on along the first row; b starts the second one, and is there from its first frame.
		expect(left("a")).toBeGreaterThan(at)
		expect(left("a")).toBeLessThan(at + 207)
		expect(top("a")).toBeCloseTo(top("new"), 0)
		expect(top("b")).toBeCloseTo(second, 0)
		expect(leaving()?.textContent).toBe("b")
	})

	test("a card still coming in goes on doing so when the next change leaves it in its place", async () => {
		await render(<Grid start={["a", "b", "c"]} height={() => 240} />)
		change({ rows: ["new", "a", "b", "c"] })
		for (const animation of moving()) animation.currentTime = 60
		const opacity = (key: string) => Number(getComputedStyle(row(key) as Element).opacity)
		const shown = opacity("new")
		expect(shown).toBeGreaterThan(0)
		change({ rows: ["new", "a", "c"] })
		expect(opacity("new")).toBeGreaterThanOrEqual(shown - 0.01)
		expect(leaving()?.textContent).not.toContain("new")
	})

	test("a card slides along its row also when the row takes another height", async () => {
		await render(<Grid start={["a", "b", "c"]} height={(key) => (key === "b" ? 60 : 40)} />)
		change({ rows: ["new", "a", "b", "c"] })
		holdAll()
		expect(leaving()?.textContent).toBe("b")
		expect(getComputedStyle(row("a") as Element).opacity).toBe("1")
	})

	test("one change after another leaves nothing behind", async () => {
		await render(<Grid start={["a", "b", "c"]} />)
		change({ rows: ["new", "a", "b", "c"] })
		change({ rows: ["newer", "new", "a", "b", "c"] })
		change({ rows: ["newer", "new", "b", "c"] })
		change({ rows: ["newer", "new", "b"] })
		await settled()
		expect(leaving()?.childElementCount).toBe(0)
	})

	test("a card on its way out that is scrolled out of sight is gone after the next change", async () => {
		await render(
			<>
				<Grid start={["a", "b", "c"]} height={() => 240} />
				<div style={{ height: 3000 }} />
			</>,
		)
		change({ rows: ["new", "a", "b", "c"] })
		expect(leaving()?.textContent).toBe("b")
		window.scrollTo(0, 2000)
		change({ rows: ["newer", "new", "a", "b", "c"] })
		await settled()
		window.scrollTo(0, 0)
		expect(leaving()?.childElementCount).toBe(0)
	})
})

describe("a list in a card, inside another list", () => {
	let set: (next: { rows: string[]; chips: string[] }) => void

	function CardUnderRows({ rows, chips }: { rows: string[]; chips: string[] }) {
		const [state, setState] = useState({ rows, chips })
		set = (next) => flushSync(() => setState(next))
		return (
			<div data-testid="page" style={{ height: 300, overflowY: "auto" }}>
				<ListMotion order={[...state.rows, "#card"]}>
					{state.rows.map((key) => (
						<div key={key} {...listItem(key)} style={{ height: 40 }} />
					))}
					<div {...listItem("#card")}>
						<section {...listCard} data-testid="card">
							<ListMotion order={state.chips}>
								{state.chips.map((key) => (
									<div key={key} {...listItem(key)} style={{ height: 40 }} />
								))}
							</ListMotion>
						</section>
					</div>
				</ListMotion>
			</div>
		)
	}
	const box = (id: string) => page.getByTestId(id).element() as HTMLElement
	const fromTop = (key: string) => top(key) - box("card").getBoundingClientRect().top

	test("the card's edge goes with its rows", async () => {
		await render(<CardUnderRows rows={["a"]} chips={["x", "y", "z"]} />)
		set({ rows: ["a"], chips: ["y", "z"] })
		expect(box("card").offsetHeight).toBe(120)
		holdAll()
		// The last row's end and the card's stay together all the way.
		expect(box("card").offsetHeight).toBeLessThan(120)
		expect(Math.abs(fromTop("z") + 40 - box("card").offsetHeight)).toBeLessThan(1)
		for (const animation of moving()) animation.play()
		await settled()
		expect(box("card").offsetHeight).toBe(80)
	})

	test("its rows play only what moved in the card, wherever the card itself goes", async () => {
		await render(<CardUnderRows rows={["a"]} chips={["x", "y"]} />)
		set({ rows: ["a", "b", "c"], chips: ["y"] })
		// The card has two rows' way to go; in it, the chip starts from the one place it stood.
		expect(Math.abs(fromTop("y") - 40)).toBeLessThan(1)
		await settled()
		expect(fromTop("y")).toBe(0)
	})

	test("at the end of the page a shorter card does not pull the page along at once", async () => {
		const rows = ["a", "b", "c", "d", "e", "f", "g", "h"]
		await render(<CardUnderRows rows={rows} chips={["x", "y"]} />)
		box("page").scrollTop = 1000
		const before = box("page").scrollTop
		expect(before).toBe(100)
		const stood = top("x")
		set({ rows, chips: ["y"] })
		expect(box("page").scrollTop).toBe(before)
		// The row on its way out starts from where it stood, not from where the page would have gone.
		const ghost = box("card").querySelector("[data-list-leaving]")?.firstElementChild
		expect(Math.abs((ghost?.getBoundingClientRect().top ?? 0) - stood)).toBeLessThan(1)
		await settled()
		expect(box("page").scrollTop).toBe(before - 40)
	})
})

describe("focus", () => {
	test("goes to the same control in the row that took the place", async () => {
		const screen = await render(<List start={ROWS} />)
		screen.getByRole("button", { name: "b" }).element().focus()
		await userEvent.keyboard("{Enter}")
		await expect.element(screen.getByRole("button", { name: "c" })).toHaveFocus()
		// Past a heading, to the next row there is.
		await userEvent.keyboard("{Enter}")
		await expect.element(screen.getByRole("button", { name: "d" })).toHaveFocus()
		// The last row's place goes to the one before it.
		await userEvent.keyboard("{Enter}")
		await expect.element(screen.getByRole("button", { name: "a" })).toHaveFocus()
	})

	test.each([
		["pressed another part of the page", () => page.getByText("Elsewhere").click()],
		[
			"only scrolled with a finger on the row",
			async () => {
				const press = { bubbles: true, pointerType: "touch" }
				row("b")?.dispatchEvent(new PointerEvent("pointerdown", press))
				row("b")?.dispatchEvent(new PointerEvent("pointercancel", press))
			},
		],
	])("is left alone when the person %s since", async (_name, moveOn) => {
		await render(
			<>
				<List start={ROWS} />
				<p>Elsewhere</p>
			</>,
		)
		row("b")?.querySelector("button")?.focus()
		row("b")?.querySelector("button")?.blur()
		await moveOn()
		change({ rows: without("b") })
		await settled()
		expect(document.activeElement).toBe(document.body)
	})

	test("stays where it is when another row leaves", async () => {
		const screen = await render(<List start={ROWS} />)
		screen.getByRole("button", { name: "d" }).element().focus()
		change({ rows: without("a") })
		await settled()
		await expect.element(screen.getByRole("button", { name: "d" })).toHaveFocus()
	})
})
