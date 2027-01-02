import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { Icon } from "../icons/Icon"
import { FadeImage } from "./FadeImage"
import { FilterChoices, type FilterGroup } from "./FilterChoices"

const meta = { title: "Components/FilterChoices" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const PHONE = { density: "comfortable", viewport: { value: "phone", isRotated: false } }
const DESKTOP = { density: "compact", viewport: { value: "desktop", isRotated: false } }

const food = (id: string, label: string) => ({
	id,
	label,
	mark: <FadeImage src={`/art/food/${id}.webp`} alt="" loading="eager" waiting={null} />,
})
/** As the Library's: a mark to each choice, and a group of bare words. */
const CHIPS: FilterGroup<string>[] = [
	{
		title: "Time",
		chips: true,
		options: [
			{ id: "30", label: "30 min or less", mark: <Icon name="timer" size="lg" /> },
			{ id: "60", label: "An hour or more", mark: <Icon name="clock" size="lg" /> },
		],
	},
	{
		title: "Main ingredient",
		chips: true,
		options: [
			food("eggs", "Eggs"),
			food("beans", "Beans and lentils"),
			food("vegetables", "A name too long for the column it stands in"),
			food("cheese", "Cheese"),
			food("fish", "Fish"),
		],
	},
	{
		title: "Tags",
		chips: true,
		options: ["batch cooking", "quick", "vegetarian"].map((tag) => ({ id: tag, label: tag })),
	},
]
/** As the Plan's. */
const ROWS: FilterGroup<string>[] = [
	{
		title: "Meal",
		options: [
			{ id: "lunch", label: "Lunch", icon: "lunch" },
			{ id: "dinner", label: "Dinner", icon: "dinner" },
		],
	},
	{ title: "Status", options: [{ id: "cooked", label: "Cooked", icon: "done", filled: true }] },
]

function Choices({ groups, start }: { groups: FilterGroup<string>[]; start: string[] }) {
	const [selected, setSelected] = useState(start)
	return (
		<div className="w-88 max-w-full">
			<FilterChoices
				groups={groups}
				selected={selected}
				onToggle={(id) =>
					setSelected((all) =>
						all.includes(id) ? all.filter((each) => each !== id) : [...all, id],
					)
				}
			/>
		</div>
	)
}

const shows = (
	globals: Story["globals"],
	groups: FilterGroup<string>[],
	start: string[],
): Story => ({
	tags: ["visual"],
	globals,
	render: () => <Choices groups={groups} start={start} />,
})
export const Chips = shows(PHONE, CHIPS, ["30", "eggs", "quick"])
export const ChipsOnTheDesktop = shows(DESKTOP, CHIPS, ["30", "eggs", "quick"])
export const Rows = shows(PHONE, ROWS, ["dinner"])
