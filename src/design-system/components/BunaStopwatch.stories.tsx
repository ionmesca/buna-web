import type { Meta, StoryObj } from "@storybook/react-vite"
import { BunaStopwatch } from "./BunaStopwatch"

const meta = {
	title: "Components/BunaStopwatch",
	component: BunaStopwatch,
	args: { height: 42, state: "running" },
} satisfies Meta<typeof BunaStopwatch>

export default meta
type Story = StoryObj<typeof meta>

/** Running down, paused, and done. */
export const States: Story = {
	tags: ["visual"],
	render: ({ height }) => (
		<div className="flex items-center gap-lg p-lg">
			{[1, 0.6, 0.25].map((left) => (
				<BunaStopwatch key={left} height={height} state="running" left={left} />
			))}
			<BunaStopwatch height={height} state="paused" left={0.6} />
			<BunaStopwatch height={height} state="done" />
		</div>
	),
}
