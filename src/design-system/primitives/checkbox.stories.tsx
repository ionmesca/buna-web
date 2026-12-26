import type { Meta, StoryObj } from "@storybook/react-vite"
import type * as React from "react"
import { expect } from "storybook/test"
import { Checkbox } from "./checkbox"

const meta = {
	title: "Primitives/Checkbox",
	component: Checkbox,
} satisfies Meta<typeof Checkbox>

export default meta
type Story = StoryObj<typeof meta>

const ROW = "flex min-h-(--touch-target) items-center gap-md text-body text-label-primary"

/** A wrapping label: UI SDK labels its control through the hidden input inside it. */
function Row({ children }: { children: React.ReactNode }) {
	// biome-ignore lint/a11y/noLabelWithoutControl: the UI SDK control inside renders the labelled input
	return <label className={ROW}>{children}</label>
}

/** Unchecked, checked, mixed, and disabled. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col">
			<Row>
				<Checkbox />
				Lemons
			</Row>
			<Row>
				<Checkbox defaultChecked />
				Basmati rice
			</Row>
			<Row>
				<Checkbox defaultChecked="indeterminate" />
				Spices (2 of 5)
			</Row>
			<Row>
				<Checkbox disabled />
				Olive oil
			</Row>
			<Row>
				<Checkbox defaultChecked disabled />
				Salt
			</Row>
		</div>
	),
}

export const Toggles: Story = {
	render: () => (
		<Row>
			<Checkbox />
			Lemons
		</Row>
	),
	play: async ({ canvas, userEvent }) => {
		const box = canvas.getByRole("checkbox", { name: "Lemons" })
		await userEvent.click(box)
		await expect(box).toBeChecked()
		await userEvent.click(canvas.getByText("Lemons"))
		await expect(box).not.toBeChecked()
	},
}
