import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { TallyTag } from "./TallyTag"

const meta = {
	title: "Components/TallyTag",
	component: TallyTag,
	args: { count: 8 },
} satisfies Meta<typeof TallyTag>

export default meta
type Story = StoryObj<typeof meta>

/** A first cook, a closed group, two rows, and a long history capped at 30 marks. */
export const Counts: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-wrap gap-lg">
			{[1, 5, 12, 31].map((count) => (
				<TallyTag key={count} count={count} className="w-40" />
			))}
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("img", { name: "Cooked once" })).toBeVisible()
		await expect(canvas.getByRole("img", { name: "Cooked 12 times" })).toBeVisible()
	},
}

/** Done: only the newest mark, in tomato, draws itself on, 200 ms after the tag appears. */
export const DrawNewest: Story = {
	args: { count: 8, drawNewest: true },
}
