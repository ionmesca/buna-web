import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, waitFor, within } from "storybook/test"
import { Button } from "../primitives/button"
import { InputDrawer, InputDrawerField } from "./InputDrawer"

const meta = {
	title: "Components/InputDrawer",
	component: InputDrawer,
	args: {
		title: "Add item",
		action: "Add",
		ready: false,
		fields: null,
		onOpenChange: fn(),
		onSubmit: fn(),
	},
} satisfies Meta<typeof InputDrawer>

export default meta
type Story = StoryObj<typeof meta>

const form = () => within(document.body)

/** Two fields on one card. Nothing typed yet: the button is dimmed, and Enter does nothing. */
export const Empty: Story = {
	tags: ["visual"],
	render: function Render(args) {
		const [item, setItem] = useState("")
		const [amount, setAmount] = useState("")
		return (
			<InputDrawer
				{...args}
				ready={item.trim() !== ""}
				fields={
					<>
						<InputDrawerField
							label="Item"
							value={item}
							onValueChange={setItem}
							placeholder="Oat milk"
						/>
						<InputDrawerField
							label="Amount"
							value={amount}
							onValueChange={setAmount}
							placeholder="1 l"
						/>
					</>
				}
			/>
		)
	},
	play: async ({ args, userEvent }) => {
		const item = await form().findByLabelText("Item")
		await waitFor(() => expect(item).toHaveFocus())
		await userEvent.keyboard("{Enter}")
		await expect(args.onSubmit).not.toHaveBeenCalled()
		await expect(form().getByRole("button", { name: "Add" })).toBeDisabled()
	},
}

/** Typed: the button is ready and sends the form (Enter does too: sheet.browser.test.tsx). */
export const Ready: Story = {
	...Empty,
	tags: ["visual"],
	play: async ({ args, userEvent }) => {
		await userEvent.type(await form().findByLabelText("Item"), "Oat milk")
		await userEvent.click(form().getByRole("button", { name: "Add" }))
		await expect(args.onSubmit).toHaveBeenCalled()
	},
}

/** Several lines that grow with the text, a problem under the field, and a quiet way to another form. */
export const Problem: Story = {
	tags: ["visual"],
	args: {
		title: "Import recipe",
		action: "Import",
		ready: true,
		fields: (
			<InputDrawerField
				label="Links"
				value={"https://www.example.com/recipes/green-curry\nnot a link"}
				onValueChange={() => {}}
				rows={4}
				problem="That doesn't look like a link. Paste a recipe URL."
			/>
		),
		more: <Button variant="quiet">Paste one link</Button>,
	},
	play: async () => {
		const links = await form().findByLabelText("Links")
		await expect(links).toBeInvalid()
		await expect(links).toHaveAccessibleDescription(
			"That doesn't look like a link. Paste a recipe URL.",
		)
	},
}
