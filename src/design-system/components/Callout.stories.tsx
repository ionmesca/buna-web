import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor } from "storybook/test"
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
							Get a €10 pack: 100 messages and 90 voice minutes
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

/** A moment worth a photo: the pavlova takes the card's top corners and stands out above it. */
export const WithPicture: Story = {
	tags: ["visual"],
	render: () => (
		<div className="max-w-md">
			<Callout
				tone="success"
				role="status"
				title="You're on Cloud Plus"
				picture="pavlova"
				actions={
					<a href="#plan" className={calloutAction("success")}>
						Back to Buna
					</a>
				}
			>
				Everyone in your household now has 200 messages, 30 voice minutes and 100 imports a month.
			</Callout>
		</div>
	),
	play: async ({ canvasElement }) => {
		await waitFor(() => {
			for (const photo of canvasElement.querySelectorAll("[data-photo-band] img"))
				expect(getComputedStyle(photo).opacity).toBe("1")
		})
		const card = canvasElement.querySelector("[role=status]") as HTMLElement
		const band = canvasElement.querySelector("[data-photo-band]") as HTMLElement
		// What rises above the photo stands out over the card's top edge.
		await expect(band.getBoundingClientRect().top).toBeLessThan(card.getBoundingClientRect().top)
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
