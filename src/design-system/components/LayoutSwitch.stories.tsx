import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect } from "storybook/test"
import { type Layout, LayoutSwitch } from "./LayoutSwitch"

function Demo() {
	const [layout, setLayout] = useState<Layout>("list")
	return (
		<div className="flex">
			<LayoutSwitch value={layout} onValueChange={setLayout} />
		</div>
	)
}

const meta = {
	title: "Components/LayoutSwitch",
	component: LayoutSwitch,
	args: { value: "list", onValueChange: () => undefined },
	render: () => <Demo />,
} satisfies Meta<typeof LayoutSwitch>

export default meta
type Story = StoryObj<typeof meta>

export const Switch: Story = {
	tags: ["visual"],
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Grid" }))
		await expect(canvas.getByRole("button", { name: "Grid" })).toHaveAttribute(
			"aria-pressed",
			"true",
		)
		await expect(canvas.getByRole("button", { name: "List" })).toHaveAttribute(
			"aria-pressed",
			"false",
		)
	},
}
