import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect } from "storybook/test"
import { TitleAndServes, type TitleAndServesProps } from "./TitleAndServes"

const meta = { title: "Components/TitleAndServes" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

function Card({
	start,
	...rest
}: { start: { title: string; servings: string } } & Partial<TitleAndServesProps>) {
	const [{ title, servings }, set] = useState(start)
	return (
		<div className="max-w-120">
			<TitleAndServes
				title={title}
				servings={servings}
				max={100}
				onTitle={(next) => set({ title: next, servings })}
				onServings={(next) => set({ title, servings: next })}
				{...rest}
			/>
		</div>
	)
}

/** Serves steps, and takes a typed count. */
export const Filled: Story = {
	render: () => <Card start={{ title: "Smoky aubergine and tomato stew", servings: "4" }} />,
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole("button", { name: "More servings" }))
		await expect(canvas.getByLabelText("Serves")).toHaveValue(5)
	},
}

export const Untitled: Story = {
	render: () => <Card start={{ title: "", servings: "" }} problem="Give the recipe a title" />,
}

/** An import that read neither for certain. */
export const InDoubt: Story = {
	render: () => (
		<Card
			start={{ title: "Stew", servings: "4" }}
			doubt={{ title: true, servings: true, why: "Worth a check: we're less sure about this" }}
		/>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByLabelText("Title")).toHaveAccessibleDescription(
			"Worth a check: we're less sure about this",
		)
	},
}
