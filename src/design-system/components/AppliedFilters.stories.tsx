import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { AppliedFilters } from "./AppliedFilters"

const FILTERS = [
	{ id: "dinner", label: "Dinner" },
	{ id: "planned", label: "Planned" },
	{ id: "vegetarian", label: "vegetarian" },
	{ id: "30", label: "Under 30 min" },
	{ id: "italian", label: "Italian" },
]

function Demo() {
	const [on, setOn] = useState(FILTERS)
	return (
		<AppliedFilters
			filters={on}
			onRemove={(id) => setOn(on.filter((each) => each.id !== id))}
			onClear={() => setOn([])}
		/>
	)
}

const meta = { title: "Components/AppliedFilters" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

/** Five filters on a phone: one line that scrolls. One goes with its ✕, all of them with Clear. */
export const Phone: Story = {
	tags: ["visual"],
	globals: { density: "comfortable", viewport: { value: "phone", isRotated: false } },
	render: () => (
		<div className="overflow-hidden px-xl">
			<Demo />
		</div>
	),
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Remove filter Planned" }))
		await expect(canvas.queryByRole("button", { name: "Remove filter Planned" })).toBeNull()
		await userEvent.click(canvas.getByRole("button", { name: "Clear" }))
		await expect(canvas.queryAllByRole("button")).toHaveLength(0)
	},
}

export const Desktop: Story = {
	globals: { density: "compact", viewport: { value: "desktop", isRotated: false } },
	render: () => <Demo />,
}
