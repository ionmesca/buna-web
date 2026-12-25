import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { CountBadge } from "./CountBadge"

const meta = {
	title: "Components/CountBadge",
	component: CountBadge,
	args: { count: 3 },
} satisfies Meta<typeof CountBadge>

export default meta
type Story = StoryObj<typeof meta>

/** One, two and three figures; zero draws nothing. */
export const Counts: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex gap-lg">
			{[0, 1, 12, 128].map((count) => (
				<CountBadge key={count} count={count} />
			))}
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByText("12")).toBeVisible()
		await expect(canvas.queryByText("0")).toBeNull()
	},
}

/** Beside a title, where nothing else says what the number counts. */
export const Named: Story = {
	args: { count: 2, label: "2 need you" },
	play: async ({ canvas }) => {
		await expect(canvas.getByText("2 need you")).toBeInTheDocument()
	},
}
