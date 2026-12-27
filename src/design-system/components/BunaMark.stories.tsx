import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { BunaMark, BunaName, BunaTile } from "./BunaMark"

const meta = {
	title: "Components/BunaMark",
	component: BunaMark,
} satisfies Meta<typeof BunaMark>

export default meta
type Story = StoryObj<typeof meta>

/** The b on its square, as on a session page and in the icons. */
export const Tile: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-wrap items-end gap-lg">
			{[16, 32, 64, 112].map((side) => (
				<BunaTile key={side} side={side} />
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const tiles = canvasElement.querySelectorAll("svg")
		await expect(tiles).toHaveLength(4)
		await expect(tiles[0]).toHaveAttribute("aria-hidden", "true")
	},
}

/** The written name stands alone: beside the b it reads as two b's. */
export const Name: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-wrap items-end gap-xl">
			<BunaName className="h-12" />
			<BunaName className="h-8" label="" />
			<BunaName className="h-5" label="" />
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("img", { name: "Buna" })).toBeVisible()
	},
}

/** The bare b takes its size and colour from where it sits. */
export const Bare: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-wrap items-end gap-xl">
			<BunaMark className="h-14 text-brand" />
			<BunaMark className="h-7 text-label-primary" />
			<BunaMark className="h-6 text-label-secondary" label="Ask Buna" />
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("img", { name: "Ask Buna" })).toBeVisible()
	},
}
