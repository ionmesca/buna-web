import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Input } from "./input"

const meta = {
	title: "Primitives/Input",
	component: Input,
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

const label = "flex flex-col gap-xs text-footnote text-label-secondary"

/** Empty with a placeholder, filled, invalid, disabled. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-sm flex-col gap-lg">
			<div className={label}>
				<label htmlFor="item">Item</label>
				<Input id="item" placeholder="Add an item…" />
			</div>
			<div className={label}>
				<label htmlFor="household">Household name</label>
				<Input id="household" defaultValue="The Oak Street kitchen" />
			</div>
			<div className={label}>
				<label htmlFor="email">Email</label>
				<Input id="email" type="email" defaultValue="sam@example" aria-invalid />
			</div>
			<div className={label}>
				<label htmlFor="invite">Invite code</label>
				<Input id="invite" defaultValue="Ready when you are" disabled />
			</div>
		</div>
	),
}

export const Typing: Story = {
	render: () => (
		<div className={label}>
			<label htmlFor="typing-item">Item</label>
			<Input id="typing-item" placeholder="Add an item…" />
		</div>
	),
	play: async ({ canvas, userEvent }) => {
		const field = canvas.getByRole("textbox", { name: "Item" })
		await userEvent.type(field, "Lemons")
		await expect(field).toHaveValue("Lemons")
	},
}
