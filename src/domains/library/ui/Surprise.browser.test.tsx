// Choosing in the Library: the one filter beside the search, and the cookie, which picks from what it
// leaves, in a sheet where there is no card beside the page and in that card where there is.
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

async function open(
	initial: LibrarySearch = {},
	beside?: { onRead(id: string): void },
	/** The address answers so many milliseconds later, as the router's does. */
	late?: number,
) {
	const app = createLibraryApp({ noImports: true })
	let asked = initial
	function Screen(): ReactNode {
		const [search, setSearch] = useState(initial)
		asked = search
		return (
			<LibraryScreen
				search={search}
				onSearch={(next) => {
					if (late === undefined) setSearch(next)
					else setTimeout(() => setSearch(next), late)
				}}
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

beforeEach(async () => {
	localStorage.clear()
	await page.viewport(390, 844)
})

describe("the filter", () => {
	const sheet = () => page.getByRole("dialog", { name: "Filters" })

	test("the recipes follow each choice; of the times one is on at a time", async () => {
		const { asked } = await open()
		await expect.element(heading("Everything 13")).toBeVisible()
		await button("Filters").click()
		await sheet().getByRole("button", { name: "20 min or less" }).click()
		await sheet().getByRole("button", { name: "30 min or less" }).click()
		await expect
			.element(sheet().getByRole("button", { name: "30 min or less" }))
			.toHaveAttribute("aria-pressed", "true")
		await expect
			.element(sheet().getByRole("button", { name: "20 min or less" }))
			.toHaveAttribute("aria-pressed", "false")
		await expect.element(heading("5 recipes")).toBeInTheDocument()
		await sheet().getByRole("button", { name: "Fish" }).click()
		await expect.element(heading("1 recipe")).toBeInTheDocument()
		await sheet().getByRole("button", { name: "Vegetables" }).click()
		expect(asked()).toEqual({ time: [30], food: ["fish", "vegetables"] })
		await sheet().getByRole("button", { name: "An hour or more" }).click()
		expect(asked()).toEqual({ evening: true, food: ["fish", "vegetables"] })
		await userEvent.keyboard("{Escape}")
		await expect.element(sheet()).not.toBeInTheDocument()

		// What applies stands over the recipes, each with its own ✕.
		await button("Remove filter An hour or more").click()
		await button("Remove filter Fish").click()
		await button("Remove filter Vegetables").click()
		await expect.element(heading("Everything 13")).toBeVisible()
		expect(asked()).toEqual({})
	})

	test("an old link's times, cuisines and food are said as they were meant", async () => {
		await open({ time: [30, 60], cuisines: ["Italian", "Japanese"], food: ["nonsense"] })
		for (const name of ["1 hr or less", "Italian", "Japanese"])
			await expect.element(button(`Remove filter ${name}`)).toBeVisible()
		await expect.element(button("Filters, 3 applied")).toBeVisible()
		await button("Filters, 3 applied").click()
		await expect
			.element(sheet().getByRole("button", { name: "1 hr or less" }))
			.toHaveAttribute("aria-pressed", "true")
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

	test("beside the page Add a recipe and the cookie take each other's place", async () => {
		await page.viewport(1440, 900)
		const { asked } = await open({ sheet: "import" }, { onRead: () => {} }, 30)
		const adding = page.getByRole("complementary", { name: "Add a recipe" })
		await expect.element(adding).toBeVisible()
		await button("Surprise me").click()
		const card = page.getByRole("complementary", { name: "Surprise me" })
		await expect.element(card).toBeVisible()
		await expect.element(adding).not.toBeInTheDocument()
		expect(asked()).toEqual({})
	})

	test("one recipe left is nothing to pick from", async () => {
		await open({ cuisines: ["Greek"] })
		await expect.element(heading("1 recipe")).toBeVisible()
		await expect.element(button("Surprise me")).toBeDisabled()
	})
})

test("with a keyboard: to a choice by its first letters, and back to the funnel", async () => {
	await page.viewport(1440, 900)
	await open()
	await expect.element(button("Filters")).toBeVisible()
	;(button("Filters").element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.element(page.getByRole("dialog", { name: "Filters" })).toBeVisible()
	await userEvent.keyboard("Ja{Enter}")
	await expect.element(heading("1 recipe")).toBeVisible()
	await userEvent.keyboard("{Escape}")
	await expect.element(button("Filters, 1 applied")).toHaveFocus()
})
