import type { Meta, StoryObj } from "@storybook/react-vite"
import { BunaStopwatch } from "./BunaStopwatch"

const meta = {
	title: "Components/BunaStopwatch",
	component: BunaStopwatch,
	args: { height: 54 },
} satisfies Meta<typeof BunaStopwatch>

export default meta
type Story = StoryObj<typeof meta>

/** Waiting (quiet), running down, and done. */
export const States: Story = {
	tags: ["visual"],
	render: ({ height }) => (
		<div className="flex items-center gap-lg bg-success-surface p-lg text-success-ink">
			<BunaStopwatch height={height} className="text-resting" />
			{[1, 0.6, 0.25, 0].map((left) => (
				<BunaStopwatch key={left} height={height} left={left} className="stroke-success-surface" />
			))}
			<BunaStopwatch height={height} />
		</div>
	),
}
