// Asking the Library: the sentence's three choices, what they leave to choose from, and the cookie, in a
// sheet where there is no card beside the page and in that card where there is.
import "@/design-system/styles/app.css"
import { type ReactNode, useState } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createLibraryApp } from "../../../../fixtures/household/library-app"
import { LibraryScreen, type LibrarySearch } from "./LibraryScreen"
import type { Card } from "./SurpriseMe"

const FakeCard: Card = ({ title, onClose, children }) => (
	<aside aria-label={title}>
		<button type="button" onClick={onClose}>
			Close
		</button>
		{children}
	</aside>
)

async function open(initial: LibrarySearch = {}, beside?: { onRead(id: string): void }) {
	const app = createLibraryApp({ noImports: true })
	let asked = initial
	function Screen(): ReactNode {
		const [search, setSearch] = useState(initial)
		asked = search
		return (
			<LibraryScreen
				search={search}
				onSearch={setSearch}
				beside={beside}
				Card={beside && FakeCard}
			/>
		)
	}
	await render(
		<app.Providers>
			<Screen />
		</app.Providers>,
	)
	return { app, asked: () => asked }
}

const button = (name: string | RegExp) =>
	page.getByRole("button", typeof name === "string" ? { name, exact: true } : { name })
const heading = (name: string) => page.getByRole("heading", { name, exact: true })
const pick = async (gap: RegExp, row: string) => {
	await button(gap).click()
	await page.getByRole("dialog").getByRole("button", { name: row }).click()
	await expect.element(page.getByRole("dialog")).not.toBeInTheDocument()
}

beforeEach(async () => {
	localStorage.clear()
	await page.viewport(390, 844)
})

describe("the sentence", () => {
	test("each choice narrows the recipes, offers no dead end, and is taken back where it stands", async () => {
		const { asked } = await open()
		await expect.element(heading("Everything 13")).toBeVisible()
		await pick(/^some time/, "30 minutes or less")
		await expect.element(heading("5 recipes")).toBeVisible()

		await button(/^things in the fridge/).click()
		const rows = page.getByRole("dialog").getByRole("button")
		await expect.element(rows.first()).toBeVisible()
		// The chicken dishes all take longer.
		expect(rows.elements().map((row) => row.textContent)).toEqual(["Fish", "Vegetables"])
		await rows.first().click()
		await expect.element(heading("1 recipe")).toBeVisible()
		expect(asked()).toEqual({ time: [30], food: "fish" })

		await button("Clear 30 minutes").click()
		await expect.element(button(/^some time/)).toHaveFocus()
		await button("Clear fish").click()
		await expect.element(heading("Everything 13")).toBeVisible()
		expect(asked()).toEqual({})
	})

	test("an old link's times and cuisines are said as they were meant", async () => {
		await open({ time: [30, 60], cuisines: ["Italian", "Japanese"] })
		await expect.element(button("Clear an hour")).toBeVisible()
		await expect.element(button("Clear Italian or Japanese")).toBeVisible()
	})
})

describe("the cookie", () => {
	const sheet = () => page.getByRole("dialog", { name: "Surprise me" })
	const dish = () => sheet().getByRole("heading", { level: 3 })

	test("holds one of the recipes on the page, and another one at each press", async () => {
		await open({ cuisines: ["Italian"] })
		await expect.element(heading("4 recipes")).toBeVisible()
		await button("Surprise me").click()
		const seen = new Set<string>()
		for (let press = 0; press < 4; press++) {
			await expect.element(dish()).toBeVisible()
			seen.add(dish().element().textContent ?? "")
			if (press < 3) await sheet().getByRole("button", { name: "Another one" }).click()
		}
		expect([...seen].sort()).toEqual([
			"Lemon farfalle",
			"Margherita pizza",
			"Mushroom risotto",
			"Tomato and bread soup",
		])
	})

	test("Let's have that opens the recipe and puts the sheet away", async () => {
		const { app } = await open()
		await button("Surprise me").click()
		const name = dish().element().textContent ?? ""
		await sheet().getByRole("button", { name: "Let's have that" }).click()
		await expect.element(sheet()).not.toBeInTheDocument()
		await expect.poll(() => app.navigations).toEqual([`/recipes/${app.library?.recipes[name]}`])
	})

	test("beside the page the card stays under the recipe it opened; closed, the cookie has the focus", async () => {
		await page.viewport(1440, 900)
		const onRead = vi.fn()
		await open({}, { onRead })
		await button("Surprise me").click()
		const card = page.getByRole("complementary", { name: "Surprise me" })
		await card.getByRole("button", { name: "Let's have that" }).click()
		expect(onRead).toHaveBeenCalledOnce()
		await expect.element(card).toBeVisible()
		await card.getByRole("button", { name: "Close" }).click()
		await expect.element(card).not.toBeInTheDocument()
		await expect.element(button("Surprise me")).toHaveFocus()
	})

	test("one recipe left needs no cookie", async () => {
		await open({ cuisines: ["Greek"] })
		await expect.element(heading("1 recipe")).toBeVisible()
		await expect.element(button("Surprise me")).not.toBeInTheDocument()
	})
})

test("with a keyboard: a choice from the sentence and back to it", async () => {
	await page.viewport(1440, 900)
	await open()
	const gap = button(/^anything/)
	await expect.element(gap).toBeVisible()
	;(gap.element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(page.getByRole("menu")).toBeVisible()
	await userEvent.keyboard("Ja{Enter}")
	await expect.element(heading("1 recipe")).toBeVisible()
	await expect.element(button(/^Japanese/)).toHaveFocus()
})
