import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "../primitives/button"
import { AdaptiveMenu, type MenuSection } from "./AdaptiveMenu"
import { ConfirmDialog } from "./ConfirmDialog"

const meta = {
	title: "Components/AdaptiveMenu",
	component: AdaptiveMenu,
	args: { label: "Collection actions", sections: [] },
} satisfies Meta<typeof AdaptiveMenu>
export default meta
type Story = StoryObj<typeof meta>

const PHONE = { density: "comfortable", viewport: { value: "phone", isRotated: false } }
const DESKTOP = { density: "compact", viewport: { value: "desktop", isRotated: false } }
const nothing = () => {}

const Dots = (props: { name: string }) => (
	<Button {...props} variant="chrome" size="icon" aria-label={props.name}>
		<Icon name="more" size="md" />
	</Button>
)

function Actions() {
	const [asking, setAsking] = useState(false)
	return (
		<div className="flex min-h-96 items-start justify-center pt-sm">
			<AdaptiveMenu
				label="Collection actions"
				title="Weeknight favourites"
				trigger={<Dots name="Collection actions" />}
				sections={[
					{
						rows: [
							{
								label: "Delete",
								icon: "delete",
								destructive: true,
								onSelect: () => setAsking(true),
							},
							{ label: "Rename", icon: "edit", onSelect: nothing },
						],
					},
				]}
			/>
			<ConfirmDialog
				open={asking}
				onOpenChange={setAsking}
				title="Delete Weeknight favourites?"
				description="Recipes stay in your library."
				confirmLabel="Delete collection"
				onConfirm={nothing}
			/>
		</div>
	)
}

function Choice() {
	const [unit, setUnit] = useState("Metric")
	const rows = [
		{ label: "Original", detail: "As the recipe wrote it" },
		{ label: "Metric", detail: "g, kg, ml, l" },
		{ label: "US", detail: "oz, lb, fl oz" },
	]
	return (
		<div className="flex min-h-96 items-start justify-center pt-sm">
			<AdaptiveMenu
				label="Units"
				trigger={<Button aria-label={`Units, ${unit}`}>{unit}</Button>}
				sections={[
					{
						note: "Spoons stay spoons. A tablespoon is the same in every system.",
						rows: rows.map((row) => ({
							...row,
							selected: row.label === unit,
							onSelect: () => setUnit(row.label),
						})),
					},
				]}
			/>
		</div>
	)
}

const TWO_SUBJECTS: MenuSection[] = [
	{
		label: "This meal",
		rows: [
			{ label: "I cooked it already", icon: "done", onSelect: nothing },
			{ label: "Skip this meal", icon: "skip", onSelect: nothing },
			{ label: "Remove from plan", icon: "removeFromPlan", destructive: true, onSelect: nothing },
		],
	},
	{
		label: "Recipe",
		rows: [
			{ label: "In Want to Try", icon: "bookmark", selected: true, onSelect: nothing },
			{ label: "Add to collection", icon: "addToCollection", onSelect: nothing },
			{ label: "Archive", icon: "archive", onSelect: nothing },
		],
	},
]
const recipe = () => (
	<div className="flex min-h-96 items-start justify-center pt-sm">
		<AdaptiveMenu
			label="Recipe actions"
			title="Slow-roast tomato and white bean soup with garlic toast"
			trigger={<Dots name="Recipe actions" />}
			sections={TWO_SUBJECTS}
		/>
	</div>
)

/** Opened by its caller, without a trigger: it says how the timer stands, and hangs from it. */
function Timer() {
	const [open, setOpen] = useState(false)
	const [minutes, setMinutes] = useState(5)
	return (
		<div className="flex min-h-96 items-end justify-center pt-sm">
			<Button onClick={() => setOpen(true)}>Rest the batter</Button>
			<AdaptiveMenu
				open={open}
				onOpenChange={setOpen}
				side="top"
				label="Rest the batter"
				description={`Step 2 · ${minutes}:00 left`}
				sections={[
					{
						rows: [
							{
								label: "Add 1 minute",
								icon: "add",
								stays: true,
								onSelect: () => setMinutes(minutes + 1),
							},
							{ label: "Stop timer", icon: "stop", onSelect: nothing },
						],
					},
				]}
			/>
		</div>
	)
}

const opens = (globals: Story["globals"], render: Story["render"]): Story => ({
	tags: ["visual"],
	globals,
	render,
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button"))
		const role = globals === PHONE ? "dialog" : "menu"
		const menu = await screen.findByRole(role)
		// Checked once it has arrived, not while it moves.
		await waitFor(() => expect(menu.getAnimations({ subtree: true })).toHaveLength(0))
	},
})

export const OnThePhone = opens(PHONE, () => <Actions />)
export const OnTheDesktop = opens(DESKTOP, () => <Actions />)
export const ChoiceOnThePhone = opens(PHONE, () => <Choice />)
export const ChoiceOnTheDesktop = opens(DESKTOP, () => <Choice />)
export const TwoSubjectsOnThePhone = opens(PHONE, recipe)
export const TwoSubjectsOnTheDesktop = opens(DESKTOP, recipe)
export const WithoutATrigger = opens(PHONE, () => <Timer />)
export const WithoutATriggerOnTheDesktop = opens(DESKTOP, () => <Timer />)
