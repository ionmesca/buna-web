import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { EmptyState } from "./EmptyState"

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

/** The five places native puts a drawing, with native copy (Plan's "week" reads as the rolling
 * plan on the web). Static on route entry. */
export const Screens: Story = {
	tags: ["visual"],
	render: () => (
		<div className="grid gap-xxl sm:grid-cols-2">
			<EmptyState
				doodle="pot"
				title="No meals planned"
				message="Your agent fills your plan here."
				action={action}
				className="pt-xl"
			/>
			<EmptyState
				doodle="tote"
				title="Nothing to buy"
				message="The agent fills this from your planned meals."
				className="pt-xl"
			/>
			<EmptyState doodle="jar" title="Nothing in the pantry" className="pt-xl" />
			<EmptyState
				doodle="bowl-steam"
				title="Nothing cooked yet"
				message="Recipes you've made show up here."
				className="pt-xl"
			/>
			<EmptyState
				doodle="cookbook"
				large
				title="Bring a recipe you love"
				message="Share it to Buna from any app, paste a link, or photograph a page. Your book lives here, and the agent plans from it."
				className="pt-xl"
			/>
			<EmptyState icon="archive" title="Nothing archived" className="pt-xl" />
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByText("Nothing to buy")).toBeVisible()
		await expect(canvas.getByRole("button", { name: "Plan the next few days" })).toBeVisible()
	},
}

/** The list just emptied in place: words and drawing rise in together (200 ms). */
export const Reveal: Story = {
	args: {
		doodle: "tote",
		title: "Nothing to buy",
		message: "The agent fills this from your planned meals.",
		reveal: true,
	},
}
