import type { Meta, StoryObj } from "@storybook/react-vite"
import { BunaLoader } from "./BunaLoader"

const meta = {
	title: "Components/BunaLoader",
	component: BunaLoader,
} satisfies Meta<typeof BunaLoader>

export default meta
type Story = StoryObj<typeof meta>

/** In a badge, in a row's end slot, over a tile, and alone on a page. */
export const Sizes: Story = {
	render: () => (
		<div className="flex items-center gap-lg">
			<BunaLoader height={14} />
			<BunaLoader />
			<BunaLoader height={32} />
			<BunaLoader height={96} />
			<BunaLoader height={96} done />
		</div>
	),
}

/** The line is cut out of the b, so it shows whatever is behind; the caller gives the ground's ink. */
export const OnAGround: Story = {
	render: () => (
		<span className="inline-flex h-12 items-center rounded-capsule bg-action-affirmative px-lg">
			<BunaLoader className="text-ink-on-solid" />
		</span>
	),
}
