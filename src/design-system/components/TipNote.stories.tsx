import type { Meta, StoryObj } from "@storybook/react-vite"
import { TipNote } from "./TipNote"

const meta = { title: "Components/TipNote" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

/** One tip, and several about the same recipe. */
export const Tips: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-(--measure-prose) flex-col gap-lg">
			<TipNote>
				<p>The whites should be fully set before you serve.</p>
			</TipNote>
			<TipNote>
				<p>Serve it with warm pita for scooping, or with slices of avocado.</p>
				<p>Make the sauce a day ahead and keep it in the fridge. Reheat it until it bubbles.</p>
			</TipNote>
		</div>
	),
}
