import type { Meta, StoryObj } from "@storybook/react-vite"
import { dishCutout, dishPhoto } from "../../../fixtures/household/demo/photos"
import { RoundDish } from "./RoundDish"

const meta = {
	title: "Components/RoundDish",
	component: RoundDish,
} satisfies Meta<typeof RoundDish>

export default meta
type Story = StoryObj<typeof meta>

/** Cut out, as its photo, and with no picture at all. */
export const Pictures: Story = {
	render: () => (
		<div className="flex gap-xl p-xl">
			<RoundDish picture={{ cutoutUrl: dishCutout("fish-tacos") }} className="size-24" />
			<RoundDish picture={{ imageUrl: dishPhoto("red-lentil-dal") }} className="size-24" />
			<RoundDish className="size-24" />
		</div>
	),
}
