import type { Meta, StoryObj } from "@storybook/react-vite"
import { WorkingArc } from "./WorkingArc"

const meta = {
	title: "Components/WorkingArc",
	component: WorkingArc,
} satisfies Meta<typeof WorkingArc>

export default meta
type Story = StoryObj<typeof meta>

/** Beside a word, in a row's end slot, and over a tile. */
export const Sizes: Story = {
	render: () => (
		<div className="flex items-center gap-lg text-label-secondary">
			<WorkingArc />
			<WorkingArc className="size-[19px]" />
			<WorkingArc className="size-5 border-2" />
		</div>
	),
}
