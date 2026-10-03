import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Textarea } from "./textarea"

const meta = {
	title: "Primitives/Textarea",
	component: Textarea,
} satisfies Meta<typeof Textarea>

export default meta
type Story = StoryObj<typeof meta>

const label = "flex flex-col gap-xs text-footnote text-label-secondary"

/** Empty, filled (it grows with its text), disabled. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-sm flex-col gap-lg">
			<div className={label}>
				<label htmlFor="note">Note for the cook</label>
				<Textarea id="note" placeholder="Less salt next time…" />
			</div>
			<div className={label}>
				<label htmlFor="eats">What the household eats</label>
				<Textarea
					id="eats"
					defaultValue="Mostly vegetarian on weekdays. Fish on Fridays. Nothing too spicy for the kids, but chilli on the side is welcome."
				/>
			</div>
			<div className={label}>
				<label htmlFor="archived">Archived note</label>
				<Textarea id="archived" defaultValue="Kept for reference" disabled />
			</div>
		</div>
	),
}

export const Typing: Story = {
	render: () => (
		<div className={label}>
			<label htmlFor="typing-note">Note for the cook</label>
			<Textarea id="typing-note" placeholder="Less salt next time…" />
		</div>
	),
	play: async ({ canvas, userEvent }) => {
		const field = canvas.getByRole("textbox", { name: "Note for the cook" })
		await userEvent.type(field, "Double the garlic")
		await expect(field).toHaveValue("Double the garlic")
	},
}
