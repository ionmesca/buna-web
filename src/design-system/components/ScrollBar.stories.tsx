import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
import { ScrollBar } from "./ScrollBar"

const meta = { title: "Components/ScrollBar", component: ScrollBar } satisfies Meta<
	typeof ScrollBar
>

export default meta
type Story = StoryObj<typeof meta>

const ROWS = Array.from({ length: 40 }, (_, i) => `Row ${i + 1}`)

/** Scroll, or bring the mouse to the end edge. */
export const BesideAList: Story = {
	render: () => (
		<div className="flex h-80 w-72 overflow-clip rounded-card bg-surface">
			{/* biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls must be reachable by key */}
			<section aria-label="Rows" tabIndex={0} className="min-w-0 flex-1 overflow-y-auto">
				{ROWS.map((row) => (
					<p key={row} className="px-lg py-sm text-body text-label-primary">
						{row}
					</p>
				))}
			</section>
			<ScrollBar />
		</div>
	),
	play: async ({ canvas, canvasElement }) => {
		canvas.getByLabelText("Rows").scrollTop = 300
		await waitFor(() => expect(canvasElement.querySelector("[data-shown]")).not.toBeNull())
	},
}
