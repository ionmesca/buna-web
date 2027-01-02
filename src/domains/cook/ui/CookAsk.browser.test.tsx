// Asking without leaving the step: a tap on the instruction, the Ask button or A opens it; what goes out
// says the recipe, the step and the servings; the answer stands over the step and is still there on the way
// back; another step has questions of its own. An ingredient opens close up, with what the same food does
// in the other parts.
import "@/design-system/styles/app.css"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import type { ChatAbout } from "@/backend"
import { cooksInHand } from "@/lib/cook-in-hand"
import { cookTestApp } from "../../../../fixtures/household/cook-app"
import { CookScreen } from "./CookScreen"

beforeEach(async () => {
	for (const cook of cooksInHand.get()) cooksInHand.drop(cook.key)
	localStorage.clear()
	sessionStorage.clear()
	await page.viewport(390, 844)
})

const INGREDIENTS = [
	{ name: "Butter", amount: 1, unit: "stick", weight: { grams: 113 }, section: "Crust" },
	{ name: "Sugar", amount: 2, unit: "tbsp", section: "Crust" },
	{ name: "Sugar", amount: 1, unit: "cup", weight: { grams: 200 }, section: "Filling" },
	{ name: "Eggs", amount: 4, section: "Filling" },
]
const STEPS = [
	{
		text: "Melt the butter until it smells nutty.",
		section: "Crust",
		ingredientIndices: [0],
		timers: [{ id: "melt", label: "Butter", durationMinutes: 4 }],
	},
	{ text: "Stir in the crumbs.", section: "Crust", ingredientIndices: [1] },
	{ text: "Beat the eggs with the rest.", section: "Filling", ingredientIndices: [2, 3] },
]

async function mount(extra: { step?: number; servings?: number } = {}) {
	const asked: Array<[string, boolean, ChatAbout | undefined]> = []
	const app = cookTestApp({
		reply: (message, withPhoto, about) => {
			asked.push([message, withPhoto, about])
			return { reply: `About step ${about?.step}: like a hazelnut.` }
		},
	})
	const recipeId = app.fake.db.insert("recipes", {
		householdId: app.fake.db.get(app.cook.recipes.pancakes)?.householdId,
		title: "Cheesecake",
		servings: 4,
		ingredients: INGREDIENTS,
		steps: STEPS,
	})
	const onClose = vi.fn()
	await render(
		<app.Providers>
			<CookScreen
				recipeId={recipeId}
				onClose={onClose}
				onDone={vi.fn()}
				onNextDish={vi.fn()}
				{...extra}
			/>
		</app.Providers>,
	)
	await expect.element(page.getByRole("listitem", { name: /Current step/ })).toBeVisible()
	return { app, asked, recipeId, onClose }
}

const button = (name: string | RegExp) => page.getByRole("button", { name })
const current = () => page.getByRole("listitem", { name: /Current step/ })
const conversation = () => page.getByRole("list", { name: "Conversation" })
const answer = (step: number) => conversation().getByText(new RegExp(`About step ${step}: like`))

describe("the step says what it takes", () => {
	test("the part, the place in it, and both measures of an amount", async () => {
		await mount()
		await expect.element(page.getByRole("heading", { name: "Cheesecake, Crust" })).toBeVisible()
		await expect.element(button("Step 1 of 2, steps and ingredients")).toHaveTextContent("1 of 2")
		const row = current().getByRole("button", { name: /^Butter/ })
		await expect.element(row).toHaveTextContent("Butter 113 g 1 stick")
		await userEvent.click(button("Next step"))
		await userEvent.click(button("Next step"))
		await expect.element(page.getByRole("heading", { name: "Cheesecake, Filling" })).toBeVisible()
		await expect.element(button("Step 1 of 1, steps and ingredients")).toBeVisible()
	})

	test("an ingredient opens close up, beside what the other part takes of it", async () => {
		const { asked, recipeId } = await mount({ step: 3 })
		await userEvent.click(current().getByRole("button", { name: /^Sugar/ }))
		const sheet = page.getByRole("dialog", { name: "Sugar" })
		await expect.element(sheet).toBeVisible()
		const uses = sheet.getByRole("list", { name: "Where it goes" }).getByRole("listitem")
		await expect
			.poll(() => uses.elements().map((li) => li.textContent))
			.toEqual(["Crust 2 tbsp", "Filling 200 g"])
		await expect.element(uses.nth(1)).toHaveAttribute("aria-current", "true")
		await userEvent.click(sheet.getByRole("button", { name: "I don't have this" }))
		await expect.element(answer(2)).toBeVisible()
		expect(asked).toEqual([
			[
				"I don't have this",
				false,
				{ recipeId, step: 2, ingredient: 2, servings: 4, units: "metric" },
			],
		])
	})
})

describe("asking over the step", () => {
	test("phone: a tap on the instruction; the answer stays with its step, and out of the others", async () => {
		const { asked, recipeId, onClose } = await mount({ servings: 8 })
		await userEvent.click(current().getByText(/^Melt the butter/))
		const sheet = page.getByRole("dialog", { name: "Crust, step 1" })
		await expect.element(sheet).toBeVisible()
		// A step with a clock is one to look at, so that comes first.
		await expect
			.poll(() =>
				sheet
					.getByRole("list", { name: "Suggestions" })
					.getByRole("button")
					.elements()
					.map((el) => el.textContent),
			)
			.toEqual(["Is it done?", "How do I do this?", "Something looks wrong"])
		await userEvent.fill(sheet.getByRole("textbox", { name: "Ask about this step" }), "How brown?")
		await userEvent.keyboard("{Enter}")
		await expect.element(answer(0)).toBeVisible()
		expect(asked).toEqual([
			["How brown?", false, { recipeId, step: 0, servings: 8, units: "metric" }],
		])
		await userEvent.keyboard("{Escape}")
		await expect.element(sheet).not.toBeInTheDocument()
		expect(onClose).not.toHaveBeenCalled()

		await userEvent.click(button("Next step"))
		await userEvent.click(button("Ask about this step"))
		const next = page.getByRole("dialog", { name: "Crust, step 2" })
		await expect.element(next.getByRole("button", { name: "How do I do this?" })).toBeVisible()
		expect(next.getByText(/How brown\?/).query()).toBeNull()
		await userEvent.keyboard("{Escape}")
		await userEvent.click(button("Back"))
		await userEvent.click(button("Ask about this step"))
		await expect.element(sheet.getByText(/How brown\?/)).toBeVisible()
	})

	test("desktop: A asks beside the steps; Space types there, Esc closes only the question", async () => {
		await page.viewport(1440, 900)
		const { onClose } = await mount()
		await userEvent.keyboard("a")
		const field = page.getByRole("textbox", { name: "Ask about this step" })
		await expect.element(field).toHaveFocus()
		await userEvent.keyboard("How brown?{Enter}")
		await expect.element(answer(0)).toBeVisible()
		// Talked about, it stays while the hands go on, under its own step's name.
		await userEvent.click(button("Next step"))
		await expect.element(page.getByRole("region", { name: "Crust, step 1" })).toBeVisible()
		await field.click()
		await userEvent.keyboard("{Escape}")
		await expect.element(field).not.toBeInTheDocument()
		await expect.element(page.getByRole("complementary", { name: "Ingredients" })).toBeVisible()
		expect(onClose).not.toHaveBeenCalled()
		// The keys belong to the steps again, and nothing was asked here yet.
		await userEvent.keyboard("{ArrowRight}")
		await expect.element(page.getByRole("heading", { name: "Cheesecake, Filling" })).toBeVisible()
		await userEvent.keyboard("{Escape}")
		expect(onClose).toHaveBeenCalledTimes(1)
	})

	test("desktop: a question nobody asked closes when the cook moves on", async () => {
		await page.viewport(1440, 900)
		await mount()
		await userEvent.click(current().getByRole("button", { name: /^Butter/ }))
		await expect.element(page.getByRole("region", { name: "Butter" })).toBeVisible()
		await userEvent.keyboard("{ArrowRight}")
		await expect.element(page.getByRole("region", { name: "Butter" })).not.toBeInTheDocument()
		await expect.element(page.getByRole("complementary", { name: "Ingredients" })).toBeVisible()
	})
})
