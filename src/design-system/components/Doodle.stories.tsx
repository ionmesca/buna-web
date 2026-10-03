import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { DOODLE_NAMES } from "../art/doodles.art"
import { Doodle } from "./Doodle"

const meta = {
	title: "Components/Doodle",
	component: Doodle,
	args: { name: "pot" },
} satisfies Meta<typeof Doodle>

export default meta
type Story = StoryObj<typeof meta>

/** All 30 drawings, still: the quiet look (empty screens, never green) and the colour look
 * (on plate and tag photos). */
export const Library: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-sm">
			{DOODLE_NAMES.map((name) => (
				<figure
					key={name}
					className="flex flex-col items-center gap-xs rounded-row bg-card p-sm shadow-hairline"
				>
					<span className="flex gap-xs">
						<Doodle name={name} className="size-12" />
						<Doodle name={name} look="colour" className="size-12" />
					</span>
					<figcaption className="text-caption text-label-secondary">{name}</figcaption>
				</figure>
			))}
		</div>
	),
}

/** A screen's single hero drawing drawing itself on once: one line at a time, colour blocks stamp
 * in when the outline closes. Reduced motion: a 150 ms fade. */
export const DrawOn: Story = {
	render: () => (
		<div className="flex gap-xl">
			<Doodle name="pot" draw className="size-24" />
			<Doodle name="tomato" look="colour" draw className="size-24" />
		</div>
	),
	play: async ({ canvasElement }) => {
		const lines = canvasElement.querySelectorAll<SVGPathElement>("[data-doodle=pot] path")
		await waitFor(
			() =>
				expect(getComputedStyle(lines[lines.length - 1] as Element).strokeDashoffset).toBe("0px"),
			{
				timeout: 2000,
			},
		)
	},
}
