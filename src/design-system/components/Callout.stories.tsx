import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Callout, calloutAction, calloutDismiss } from "./Callout"

const meta = {
	title: "Components/Callout",
	component: Callout,
	args: { title: "You're on Cloud Plus" },
} satisfies Meta<typeof Callout>

export default meta
type Story = StoryObj<typeof meta>

/** A result that went right (tinted) and a choice to make (a card), side by side. */
export const Tones: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid max-w-3xl gap-xl">
			<Callout
				tone="success"
				role="status"
				title="You're on Cloud Plus"
				actions={
					<a href="#plan" className={calloutAction("success")}>
						Back to Buna
					</a>
				}
			>
				Everyone in your household now has 200 messages, 30 voice minutes and 100 imports a month.
			</Callout>
			<Callout
				titleId="callout-choice"
				title="That's all 10 messages for December"
				actions={
					<>
						<button type="button" className={calloutAction()}>
							Get Cloud Plus
						</button>
						<button type="button" className={calloutAction()}>
							Get a pack
						</button>
						<a href="#plan" className={calloutDismiss}>
							Not now
						</a>
					</>
				}
				footnote="Pack credits stay valid for about 12 months."
			>
				They reset January 1. Cloud Plus gives you 200 messages a month and voice.
			</Callout>
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent("You're on Cloud Plus")
		await expect(
			canvas.getByRole("region", { name: "That's all 10 messages for December" }),
		).toBeVisible()
	},
}

/** The first thing to read on its page: a larger title, quieter words under it. */
export const Lead: Story = {
	args: {
		lead: true,
		title: "You've used December's 30 voice minutes",
		titleId: "callout-lead",
		children: "Minutes reset January 1, and text chat still works in the meantime.",
	},
}

/** Words only: no actions, no footnote. */
export const WordsOnly: Story = {
	args: {
		title: "You've used December's 100 imports",
		titleId: "callout-words",
		children: "Imports reset January 1. Everything already in your library stays where it is.",
	},
}
