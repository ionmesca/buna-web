import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { FilterDrawer, type FilterGroup } from "./FilterDrawer"

const meta = { title: "Components/FilterDrawer" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const PHONE = { density: "comfortable", viewport: { value: "phone", isRotated: false } }
const DESKTOP = { density: "compact", viewport: { value: "desktop", isRotated: false } }

const MEALS: FilterGroup<string>[] = [
	{
		title: "Meal",
		options: [
			{ id: "breakfast", label: "Breakfast", icon: "breakfast" },
			{ id: "lunch", label: "Lunch", icon: "lunch" },
			{ id: "dinner", label: "Dinner", icon: "dinner" },
		],
	},
	{
		title: "Status",
		options: [
			{ id: "suggested", label: "Suggested", icon: "circleDashed" },
			{ id: "planned", label: "Planned", icon: "circle" },
			{ id: "cooked", label: "Cooked", icon: "done", filled: true },
			{ id: "skipped", label: "Skipped", icon: "skipped" },
		],
	},
]
const MANY_TAGS: FilterGroup<string>[] = [
	{
		title: "Tags",
		options: [
			"batch cooking",
			"breakfast",
			"comfort food",
			"freezer",
			"high protein",
			"lunchbox",
			"one pan",
			"quick",
			"vegan",
			"vegetarian",
		].map((tag) => ({ id: tag, label: tag, icon: "tag" })),
	},
	{
		title: "Time",
		options: [
			{ id: "30", label: "Under 30 min", icon: "timer" },
			{ id: "60", label: "Under 1 hour", icon: "clock" },
		],
	},
]

function Filters({ groups, start }: { groups: FilterGroup<string>[]; start: string[] }) {
	const [selected, setSelected] = useState(start)
	return (
		<div className="flex min-h-[640px] items-start justify-end">
			<FilterDrawer
				groups={groups}
				selected={selected}
				onToggle={(id) =>
					setSelected((all) =>
						all.includes(id) ? all.filter((each) => each !== id) : [...all, id],
					)
				}
				onClear={() => setSelected([])}
			/>
		</div>
	)
}

const opens = (
	globals: Story["globals"],
	groups: FilterGroup<string>[],
	start: string[],
): Story => ({
	tags: ["visual"],
	globals,
	render: () => <Filters groups={groups} start={start} />,
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: /^Filters/ }))
		const filters = await screen.findByRole("dialog", { name: "Filters" })
		// Checked once it has arrived, not while it moves.
		await waitFor(() => expect(filters.getAnimations({ subtree: true })).toHaveLength(0))
	},
})

export const OnThePhone = opens(PHONE, MEALS, ["dinner", "cooked"])
export const OnTheDesktop = opens(DESKTOP, MEALS, ["dinner", "cooked"])
export const NothingChosen = opens(PHONE, MEALS, [])
export const ManyTags = opens(PHONE, MANY_TAGS, ["quick"])
export const ManyTagsOnTheDesktop = opens(DESKTOP, MANY_TAGS, ["quick"])
