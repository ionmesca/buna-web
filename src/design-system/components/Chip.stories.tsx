import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Chip } from "./Chip"

const meta = {
	title: "Components/Chip",
	component: Chip,
	args: { children: "Quick" },
} satisfies Meta<typeof Chip>

export default meta
type Story = StoryObj<typeof meta>

/** Resting, chosen, one that opens something, disabled, two with a mark; at both sizes. */
export const Matrix: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-md">
			{(["md", "lg"] as const).map((size) => (
				<div key={size} className="flex flex-wrap gap-sm">
					<Chip size={size} selected={false}>
						Vegetarian
					</Chip>
					<Chip size={size} selected>
						Quick
					</Chip>
					<Chip size={size}>
						<Icon name="plan" size="sm" />
						Thu 8 Oct
					</Chip>
					<Chip size={size} aria-disabled>
						Peanuts
					</Chip>
					<Chip size={size} selected={false} mark={<Icon name="clock" size="lg" />}>
						Tonight
					</Chip>
					<Chip size={size} selected mark={<Icon name="clock" size="lg" />}>
						Tomorrow
					</Chip>
				</div>
			))}
		</div>
	),
}

function Choice() {
	const [on, setOn] = useState(false)
	return (
		<Chip selected={on} onClick={() => setOn(!on)}>
			Quick
		</Chip>
	)
}

/** A choice is a toggle: it says whether it is chosen. */
export const Choose: Story = {
	render: () => <Choice />,
	play: async ({ canvas, userEvent }) => {
		const chip = canvas.getByRole("button", { name: "Quick" })
		await expect(chip).toHaveAttribute("aria-pressed", "false")
		await userEvent.click(chip)
		await expect(chip).toHaveAttribute("aria-pressed", "true")
	},
}
