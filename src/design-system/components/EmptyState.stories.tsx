import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { EmptyState } from "./EmptyState"
import { EmptyPan } from "./OnTheB"

const meta = {
	title: "Components/EmptyState",
	component: EmptyState,
	args: { title: "No meals planned" },
} satisfies Meta<typeof EmptyState>

export default meta
type Story = StoryObj<typeof meta>

const action = (
	<button
		type="button"
		className="rounded-capsule bg-card px-lg py-sm text-body text-label-primary shadow-hairline"
	>
		Plan the next few days
	</button>
)

/** Screens with their pictures, and a settings gate with its glyph. */
export const Screens: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid gap-xxl sm:grid-cols-2">
			<EmptyState
				picture={<EmptyPan />}
				title="This recipe has no steps"
				action={action}
				className="pt-xl"
			/>
			<EmptyState
				art="bag"
				title="Nothing to buy"
				message="Your planned meals fill this."
				className="pt-xl"
			/>
			<EmptyState art="canisters" title="Nothing in the pantry" className="pt-xl" />
			<EmptyState
				art="egg"
				title="Nothing cooked yet"
				message="Recipes you've made show up here."
				className="pt-xl"
			/>
			<EmptyState
				art="pancakes"
				title="Bring a recipe you love"
				message="Share it to Buna from any app, paste a link, or photograph a page. Your book lives here, and the agent plans from it."
				className="pt-xl"
			/>
			<EmptyState
				icon="privacy"
				title="Only the owner of this Buna can see this"
				className="pt-xl"
			/>
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByText("Nothing to buy")).toBeVisible()
		await expect(canvas.getByRole("button", { name: "Plan the next few days" })).toBeVisible()
	},
}

/** The list just emptied in place: words and picture rise in together (200 ms). */
export const Reveal: Story = {
	args: {
		art: "bag",
		title: "Nothing to buy",
		message: "Your planned meals fill this.",
		reveal: true,
	},
}
