import type { Meta, StoryObj } from "@storybook/react-vite"
import { type DayState, DaySticker } from "./DaySticker"

const meta = {
	title: "Components/DaySticker",
	component: DaySticker,
	args: { weekday: 1, state: "planned" },
} satisfies Meta<typeof DaySticker>

export default meta
type Story = StoryObj<typeof meta>

const STATES: Array<DayState | undefined> = ["planned", "suggested", "empty", "cooked", undefined]

/** Every day in its colour: planned, suggested, empty, cooked, and the plain one that holds a print. */
export const Days: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-lg p-lg">
			{STATES.map((state) => (
				<div key={state ?? "plain"} className="flex gap-sm">
					{[0, 1, 2, 3, 4, 5, 6].map((weekday) => (
						<DaySticker key={weekday} weekday={weekday} state={state} className="w-15" />
					))}
				</div>
			))}
		</div>
	),
}
