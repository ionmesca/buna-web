import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { ServingsStepper } from "./ServingsStepper"

const meta = { title: "Components/ServingsStepper" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

function Counting({ start }: { start: number }) {
	const [count, setCount] = useState(start)
	return (
		<ServingsStepper
			fewer={count > 1}
			more={count < 20}
			onStep={(delta) => setCount(count + delta)}
		>
			<output className="min-w-10 text-center text-subtitle-strong tabular">{count}</output>
		</ServingsStepper>
	)
}

/** Between its ends, and at each of them. */
export const Counts: Story = {
	render: () => (
		<div className="flex flex-wrap gap-lg">
			<Counting start={4} />
			<Counting start={1} />
			<Counting start={20} />
		</div>
	),
	play: async ({ canvas }) => {
		const [middle] = canvas.getAllByRole("button", { name: "More servings" })
		await userEvent.click(middle as HTMLElement)
		await expect(canvas.getByText("5")).toBeVisible()
	},
}

/** Nothing chosen yet: only more is offered, and the words are placeholder ink on the card. */
export const NotSet: Story = {
	render: () => (
		<div className="card-surface flex justify-end p-lg">
			<ServingsStepper
				fewer={false}
				more
				onStep={() => {}}
				className="bg-transparent shadow-hairline"
			>
				<output className="w-16 text-center text-body text-placeholder">Not set</output>
			</ServingsStepper>
		</div>
	),
}
