import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { Button } from "../primitives/button"
import { RollingCount } from "./RollingCount"

const meta = {
	title: "Components/RollingCount",
	component: RollingCount,
	args: { value: 9 },
} satisfies Meta<typeof RollingCount>

export default meta
type Story = StoryObj<typeof meta>

function Counter({ value }: { value: number }) {
	const [count, setCount] = useState(value)
	return (
		<div className="flex items-center gap-md text-subtitle text-label-secondary">
			<Button size="sm" onClick={() => setCount((n) => Math.max(0, n - 1))}>
				Fewer
			</Button>
			<span role="img" aria-label={`${count} checked`} data-testid="count">
				<RollingCount value={count} />
			</span>
			<Button size="sm" onClick={() => setCount((n) => n + 1)}>
				More
			</Button>
		</div>
	)
}

export const Default: Story = {
	render: ({ value }) => <Counter value={value} />,
	play: async ({ canvas }) => {
		const count = canvas.getByTestId("count")
		// Still on the first paint; then only the digits that changed roll, and the text is the count.
		await expect(count.querySelector(".roll")).toBeNull()
		await userEvent.click(canvas.getByRole("button", { name: "More" }))
		await expect(count).toHaveTextContent("10")
		await userEvent.click(canvas.getByRole("button", { name: "More" }))
		await expect(count).toHaveTextContent("11")
		await expect(count.querySelectorAll(".roll")).toHaveLength(1)
	},
}
