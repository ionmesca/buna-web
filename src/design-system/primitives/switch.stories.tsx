import type { Meta, StoryObj } from "@storybook/react-vite"
import type * as React from "react"
import { expect } from "storybook/test"
import { Switch } from "./switch"

const meta = {
	title: "Primitives/Switch",
	component: Switch,
} satisfies Meta<typeof Switch>

export default meta
type Story = StoryObj<typeof meta>

const ROW =
	"flex min-h-(--touch-target) items-center justify-between gap-lg text-body text-label-primary"

/** A wrapping label: Base UI labels its control through the hidden input inside it. */
function Row({ children }: { children: React.ReactNode }) {
	// biome-ignore lint/a11y/noLabelWithoutControl: the Base UI control inside renders the labelled input
	return <label className={ROW}>{children}</label>
}

/** Off, on, and both disabled, as settings rows. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-sm flex-col rounded-card bg-card px-lg py-xs shadow-hairline">
			<Row>
				Suggest breakfasts
				<Switch />
			</Row>
			<Row>
				Keep the screen awake while cooking
				<Switch defaultChecked />
			</Row>
			<Row>
				Voice replies
				<Switch disabled />
			</Row>
			<Row>
				Household sharing
				<Switch defaultChecked disabled />
			</Row>
		</div>
	),
}

export const Toggles: Story = {
	render: () => (
		<Row>
			Suggest breakfasts
			<Switch />
		</Row>
	),
	play: async ({ canvas, userEvent }) => {
		const control = canvas.getByRole("switch", { name: "Suggest breakfasts" })
		await expect(control).not.toBeChecked()
		await userEvent.click(control)
		await expect(control).toBeChecked()
		control.focus()
		await userEvent.keyboard(" ")
		await expect(control).not.toBeChecked()
	},
}
