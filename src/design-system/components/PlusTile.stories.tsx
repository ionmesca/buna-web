import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { type PlusAction, PlusPanel, PlusTile } from "./PlusTile"

const meta = {
	title: "Components/PlusTile",
	component: PlusTile,
	args: { icon: "add", label: "Add item", fullLabel: "Add an item" },
} satisfies Meta<typeof PlusTile>

export default meta
type Story = StoryObj<typeof meta>

const noop = () => {}
const SHOPPING: PlusAction[] = [
	{ id: "add", label: "Add item", fullLabel: "Add an item", icon: "add", onSelect: noop },
	{ id: "pantry", label: "Add to pantry", icon: "pantry", onSelect: noop },
	{
		id: "recipe",
		label: "From a recipe",
		fullLabel: "Add a recipe's ingredients",
		icon: "addToShopping",
		onSelect: noop,
	},
	{
		id: "receipt",
		label: "Check receipt",
		fullLabel: "Check a receipt",
		icon: "receipt",
		onSelect: noop,
	},
]
const PLAN: PlusAction[] = [
	{ id: "add", label: "Add a meal", icon: "add", onSelect: noop },
	{
		id: "ahead",
		label: "Plan ahead",
		fullLabel: "Plan the next few days",
		icon: "sparkles",
		onSelect: noop,
	},
	{ id: "import", label: "Import", fullLabel: "Import recipe", icon: "link", onSelect: noop },
]
const LIBRARY: PlusAction[] = [
	{
		id: "link",
		label: "Import",
		fullLabel: "Import recipe",
		icon: "link",
		onSelect: noop,
	},
	{
		id: "collection",
		label: "Collection",
		fullLabel: "New collection",
		icon: "addToCollection",
		onSelect: noop,
	},
	{
		id: "photo",
		label: "From a photo",
		fullLabel: "Snap or attach a photo",
		icon: "camera",
		onSelect: noop,
	},
	{ id: "many", label: "Many links", fullLabel: "Paste many links", icon: "paste", onSelect: noop },
]
const COOKED: PlusAction[] = [
	{
		id: "cooked",
		label: "Mark as cooked",
		fullLabel: "Mark as cooked",
		icon: "done",
		onSelect: noop,
	},
]

export const Tile: Story = {
	render: (args) => (
		<div className="w-24">
			<PlusTile {...args} />
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("button", { name: "Add an item" })).toBeVisible()
	},
}

/** The pages' panels at phone width: three and four tiles in a row, a single door as the list,
 * and Shopping at a narrow width falling back to the list rather than squeezing a label. */
export const Panels: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-xl">
			<PlusPanel title="Plan" actions={PLAN} className="max-w-90" />
			<PlusPanel title="Library" actions={LIBRARY} className="max-w-90" />
			<PlusPanel title="Shopping" actions={SHOPPING} className="max-w-90" />
			<PlusPanel title="Recipe" actions={COOKED} className="max-w-90" />
			<PlusPanel title="Shopping (narrow)" actions={SHOPPING} className="max-w-72" />
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("group", { name: "Plan" })).toHaveAttribute("data-layout", "row")
		await expect(canvas.getByRole("group", { name: "Recipe" })).toHaveAttribute(
			"data-layout",
			"list",
		)
		await expect(canvas.getByRole("group", { name: "Shopping (narrow)" })).toHaveAttribute(
			"data-layout",
			"list",
		)
	},
}

function Choose() {
	const [chosen, setChosen] = useState("nothing yet")
	const actions = PLAN.map((a) => ({ ...a, onSelect: () => setChosen(a.label) }))
	return (
		<div className="flex max-w-90 flex-col gap-md">
			<PlusPanel title="Plan" actions={actions} />
			<output className="text-caption text-label-secondary">Chose {chosen}</output>
		</div>
	)
}

/** The whole column (tile and label) is the door; screen readers hear the whole verb. */
export const Choosing: Story = {
	render: () => <Choose />,
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Plan the next few days" }))
		await expect(canvas.getByRole("status")).toHaveTextContent("Chose Plan ahead")
	},
}
