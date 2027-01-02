// A step that takes many: everything of it stays on a small phone.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import type { Chip, StepTool } from "./ingredients"
import { StepCard } from "./StepCard"

const chip = (key: string, name: string, amount: string, notes?: string): Chip => ({
	key,
	name,
	amount,
	index: Number(key),
	ingredient: { raw: name, name, ...(notes ? { notes } : {}) },
})
const chips: Chip[] = [
	{ ...chip("0", "Butter", "113 g", "cold, cubed"), also: "1 stick" },
	chip("1", "Butter", "30 g", "melted"),
	chip("2", "Ginger", "1 thumb-sized piece", "grated"),
	chip("3", "Worcestershire sauce", "about 1½ tablespoons"),
	{ ...chip("4", "Dark brown sugar", "about 150 g"), also: "about ¾ cup", inAll: true },
	chip("5", "Salt", "¾ teaspoon"),
]

test("many ingredients keep their amounts on a small phone, and two of one name their notes", async () => {
	await page.viewport(320, 568)
	const nothing = () => {}
	await render(
		<ol style={{ overflow: "hidden" }}>
			<StepCard
				step={{ text: "Mix.", timers: [], tools: [] }}
				index={0}
				place={{ n: 1, of: 1 }}
				current
				chips={chips}
				asked={false}
				onSelect={nothing}
				onIngredient={nothing}
				cardRef={nothing}
			/>
		</ol>,
	)
	await expect
		.element(page.getByRole("button", { name: /Butter cold, cubed\s+113 g\s+1 stick/ }))
		.toBeVisible()
	await expect.element(page.getByRole("button", { name: /Butter melted\s+30 g/ })).toBeVisible()
	await expect
		.element(page.getByRole("button", { name: /^Ginger\s+1 thumb-sized piece$/ }))
		.toBeVisible()
	await document.fonts.ready
	for (const button of document.querySelectorAll("ul button"))
		expect(button.scrollWidth, button.textContent ?? "").toBeLessThanOrEqual(button.clientWidth)
})

test("a step says what it is made in, and its words stay on a small phone", async () => {
	await page.viewport(320, 568)
	const nothing = () => {}
	const card = (tools: StepTool[]) => (
		<ol style={{ overflow: "hidden" }}>
			<StepCard
				step={{ text: "Pour it in.", timers: [], tools }}
				index={0}
				place={{ n: 1, of: 1 }}
				current
				chips={[]}
				asked={false}
				onSelect={nothing}
				onIngredient={nothing}
				cardRef={nothing}
			/>
		</ol>
	)
	const tin = { key: "springform-tin", name: "Springform tin", size: "23 cm" }
	const pulse = { key: "food-processor", name: "Food processor or blender" }
	const { rerender } = await render(card([tin]))
	const tools = page.getByRole("list", { name: "Tools for this step" })
	await expect.element(tools.getByRole("listitem")).toHaveTextContent("Springform tin 23 cm")
	await rerender(
		card([tin, pulse, { key: "baking-tin", name: "Baking tin", size: "2 × 23 × 33 cm" }]),
	)
	await document.fonts.ready
	for (const item of tools.element().querySelectorAll("li, span"))
		expect(item.scrollWidth, item.textContent ?? "").toBeLessThanOrEqual(item.clientWidth || 999)
	await rerender(card([]))
	await expect.element(tools).not.toBeInTheDocument()
})
