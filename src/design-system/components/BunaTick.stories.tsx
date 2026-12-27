import type { Meta, StoryObj } from "@storybook/react-vite"
import { BUNA_B } from "../art/buna-mark.art"
import { BunaTick } from "./BunaTick"

const meta = {
	title: "Components/BunaTick",
	component: BunaTick,
} satisfies Meta<typeof BunaTick>

export default meta
type Story = StoryObj<typeof meta>

/** In the belly of the b, as the loader and the stopwatch show it. */
export const InTheB: Story = {
	tags: ["visual"],
	render: () => (
		<svg
			viewBox={BUNA_B.viewBox}
			height={72}
			className="m-lg fill-current stroke-ink-on-solid text-brand"
			aria-hidden="true"
		>
			<path d={BUNA_B.path} stroke="none" />
			<BunaTick />
		</svg>
	),
}
