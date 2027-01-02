// The one filter, on both frames: it stays open while choosing, says how many are on, offers Clear
// only then, and keeps focus inside when Clear goes away.
import "../styles/app.css"
import { useState } from "react"
import { afterEach, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { FilterDrawer, type FilterGroup } from "./FilterDrawer"

afterEach(() => page.viewport(414, 896))

const GROUPS = [
	{
		title: "Status",
		options: [
			{ id: "cooked", label: "Cooked", icon: "check" },
			{ id: "skipped", label: "Skipped", icon: "close" },
		],
	},
	{
		title: "Tags",
		options: Array.from({ length: 9 }, (_, n) => ({
			id: `tag-${n}`,
			label: `Tag ${n}`,
			icon: "tag" as const,
		})),
	},
	{ title: "Nothing here", options: [] },
] as const

function Page({ groups = GROUPS }: { groups?: readonly FilterGroup<string>[] }) {
	const [selected, setSelected] = useState<string[]>([])
	return (
		<FilterDrawer
			groups={groups}
			selected={selected}
			onToggle={(id) =>
				setSelected((now) => (now.includes(id) ? now.filter((one) => one !== id) : [...now, id]))
			}
			onClear={() => setSelected([])}
		/>
	)
}

const choice = (name: string) => page.getByRole("button", { name, exact: true })

test.each([
	["phone", 390, 844],
	["desktop", 1280, 900],
] as const)(
	"%s: stays open while choosing, and Clear is there only while something is on",
	async (_, width, height) => {
		await page.viewport(width, height)
		await render(<Page />)
		await page.getByRole("button", { name: "Filters" }).click()
		const sheet = page.getByRole("dialog", { name: "Filters" })
		await expect.element(sheet).toBeVisible()
		await expect.element(choice("Clear")).not.toBeInTheDocument()
		await expect.element(page.getByText("Nothing here")).not.toBeInTheDocument()
		await choice("Cooked").click()
		await choice("Tag 3").click()
		await expect.element(choice("Cooked")).toHaveAttribute("aria-pressed", "true")
		await expect.element(choice("Tag 3")).toHaveAttribute("aria-pressed", "true")
		await choice("Clear").click()
		await expect.element(choice("Clear")).not.toBeInTheDocument()
		await expect.element(choice("Cooked")).toHaveAttribute("aria-pressed", "false")
		expect(sheet.element().contains(document.activeElement)).toBe(true)
		await choice("Skipped").click()
		await userEvent.keyboard("{Escape}")
		await expect.element(sheet).not.toBeInTheDocument()
		await expect.element(page.getByRole("button", { name: "Filters, 1 applied" })).toHaveFocus()
	},
)

test("on the desktop the page behind stays in use: its list follows each choice", async () => {
	await page.viewport(1280, 900)
	await render(
		<main>
			<Page />
		</main>,
	)
	await page.getByRole("button", { name: "Filters" }).click()
	const popover = page.getByRole("dialog", { name: "Filters" })
	await expect.element(popover).toBeVisible()
	await expect.poll(() => popover.element().getAnimations({ subtree: true }).length).toBe(0)
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(document.querySelector("main")?.closest("[inert]")).toBeNull()
	expect(getComputedStyle(document.documentElement).overflowY).not.toBe("hidden")
})

const PICTURES: readonly FilterGroup<string>[] = [
	{
		title: "Main ingredient",
		chips: true,
		options: ["Eggs", "Beans and lentils", "Cheese"].map((label) => ({
			id: label,
			label,
			mark: <svg data-mark="" className="size-full" />,
		})),
	},
	{ title: "Tags", chips: true, options: [{ id: "quick", label: "quick" }] },
]

test.each([
	["phone", 390, 844],
	["desktop", 1280, 900],
] as const)(
	"%s: loose chips, their group's name and the title share one edge, and pictures stand in columns",
	async (_, width, height) => {
		await page.viewport(width, height)
		await render(<Page groups={PICTURES} />)
		await page.getByRole("button", { name: "Filters" }).click()
		const sheet = page.getByRole("dialog", { name: "Filters" })
		await expect.element(sheet).toBeVisible()
		await expect.poll(() => sheet.element().getAnimations({ subtree: true }).length).toBe(0)
		const box = (element: Element) => element.getBoundingClientRect()
		const [eggs, beans, cheese, quick] = ["Eggs", "Beans and lentils", "Cheese", "quick"].map(
			(name) => box(choice(name).element()),
		)
		const named = ["Filters", "Main ingredient", "Tags"].map((words) =>
			box(sheet.getByText(words, { exact: true }).element()),
		)
		const left = Math.round(eggs?.left ?? 0)
		expect([...named, cheese, quick].map((each) => Math.round(each?.left ?? 0))).toEqual(
			Array(5).fill(left),
		)
		expect(beans?.top).toBe(eggs?.top)
		expect(beans?.width).toBe(eggs?.width)
		// What belongs together is nearer than what doesn't.
		const inside = (cheese?.top ?? 0) - (eggs?.bottom ?? 0)
		const between = (named[2]?.top ?? 0) - (cheese?.bottom ?? 0)
		expect(between).toBeGreaterThanOrEqual(inside * 2)
	},
)

test("a tag as long as a sentence takes two lines and pushes nothing off the sheet", async () => {
	await page.viewport(390, 844)
	const tags = [
		"Things my grandmother used to make on Sundays in winter",
		"Weeknight",
		"Freezer",
		"For the grill",
		"Summer",
		"Picnic",
	].map((label) => ({ id: label, label }))
	await render(<Page groups={[{ title: "Tags", chips: true, options: tags }]} />)
	await page.getByRole("button", { name: "Filters" }).click()
	const sheet = page.getByRole("dialog", { name: "Filters" })
	await expect.element(sheet).toBeVisible()
	for (const { label } of tags)
		expect(choice(label).element().getBoundingClientRect().right).toBeLessThanOrEqual(390 - 16)
})

test("arrow keys walk the choices and go round", async () => {
	await page.viewport(1280, 900)
	await render(<Page />)
	await page.getByRole("button", { name: "Filters" }).click()
	await expect.element(page.getByRole("dialog", { name: "Filters" })).toBeVisible()
	choice("Cooked").element().focus()
	await userEvent.keyboard("{ArrowDown}")
	await expect.element(choice("Skipped")).toHaveFocus()
	await userEvent.keyboard("{ArrowUp}{ArrowUp}")
	await expect.element(choice("Tag 8")).toHaveFocus()
})

test("a letter moves among the choices, as in a menu, and never reaches the page's shortcuts", async () => {
	await page.viewport(1280, 900)
	const heard: string[] = []
	const listen = (event: KeyboardEvent) => {
		if (!event.defaultPrevented) heard.push(event.key)
	}
	window.addEventListener("keydown", listen)
	try {
		const options = ["Suggested", "Planned", "Skipped", "Cooked"].map((label) => ({
			id: label,
			label,
			icon: "tag" as const,
		}))
		await render(<Page groups={[{ title: "Status", options }]} />)
		await page.getByRole("button", { name: "Filters" }).click()
		await expect.element(choice("Suggested")).toHaveFocus()
		await userEvent.keyboard("s")
		await expect.element(choice("Skipped")).toHaveFocus()
		await userEvent.keyboard("s")
		await expect.element(choice("Suggested")).toHaveFocus()
		await new Promise((resolve) => setTimeout(resolve, 600))
		await userEvent.keyboard("sk")
		await expect.element(choice("Skipped")).toHaveFocus()
		// Nothing starts with it: it moves nothing and still goes nowhere else.
		await userEvent.keyboard("l")
		await expect.element(choice("Skipped")).toHaveFocus()
		expect(heard).toEqual([])
		await userEvent.keyboard(" ")
		await expect.element(choice("Skipped")).toHaveAttribute("aria-pressed", "true")
		await userEvent.keyboard("{Control>}k{/Control}")
		expect(heard).toContain("k")
	} finally {
		window.removeEventListener("keydown", listen)
	}
})
