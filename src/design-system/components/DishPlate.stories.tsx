import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { DishPlate } from "./DishPlate"

const meta = {
	title: "Components/DishPlate",
	component: DishPlate,
	args: { size: "card" },
} satisfies Meta<typeof DishPlate>

export default meta
type Story = StoryObj<typeof meta>

/** A row's thumb at the desktop's and the phone's size, a card, and the Read page's hero. */
export const Sizes: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-xl">
			<div className="flex items-center gap-md">
				<DishPlate size="thumb" className="size-7 rounded-chip" />
				<DishPlate size="thumb" className="size-10" />
				<DishPlate size="thumb" className="size-17" />
			</div>
			<DishPlate size="card" className="max-w-80" />
			<DishPlate size="hero" className="max-w-180" />
			<DishPlate size="hero" className="aspect-[2/1] max-w-180" />
		</div>
	),
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelectorAll('img[src*="table/plate"]')).toHaveLength(6)
	},
}
