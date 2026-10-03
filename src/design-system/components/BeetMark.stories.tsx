import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { BeetMark, BeetMarkTile } from "./BeetMark"

const meta = {
	title: "Components/BeetMark",
	component: BeetMark,
} satisfies Meta<typeof BeetMark>

export default meta
type Story = StoryObj<typeof meta>

/** The mark in its containers: the logo square (sidebar, favicon) and the brand chip (sign-in),
 * each by the clear-space rule (ink 56% of the side, centroid at 49% down). */
export const Containers: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-xl">
			{(["logo", "brand"] as const).map((tone) => (
				<div key={tone} className="flex flex-wrap items-end gap-lg">
					{[16, 32, 64, 112].map((side) => (
						<BeetMarkTile key={side} side={side} tone={tone} />
					))}
					<span className="text-caption text-label-secondary">{tone}</span>
				</div>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const tiles = canvasElement.querySelectorAll("svg[data-tone]")
		await expect(tiles).toHaveLength(8)
		await expect(tiles[0]).toHaveAttribute("aria-hidden", "true")
	},
}

/** The bare mark takes its size and colour from where it sits: brand moments, chrome ink. */
export const Bare: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-wrap items-end gap-xl">
			<BeetMark className="h-14 text-brand" />
			<BeetMark className="h-7 text-label-primary" />
			<span className="flex items-center gap-xs text-title text-label-primary">
				<BeetMark className="h-[1em] text-brand" />
				Buna
			</span>
			<BeetMark className="h-6 text-label-secondary" label="Ask Buna" />
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("img", { name: "Ask Buna" })).toBeVisible()
	},
}

/** The sign-in chip draws its stroke on once (1.2 s). Reduced motion shows it drawn. */
export const DrawOn: Story = {
	render: () => (
		<div className="flex items-center gap-xl">
			<BeetMarkTile side={64} tone="brand" draw />
			<BeetMark className="h-16 text-brand" draw />
		</div>
	),
}
