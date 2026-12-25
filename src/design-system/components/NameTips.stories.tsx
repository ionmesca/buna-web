import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"
import { IconButton } from "./IconButton"
import { NameTips } from "./NameTips"

/** The app hands in its own Escape listener; here the tip's own is enough. */
const beforeEscape = () => () => undefined

const meta = {
	title: "Components/NameTips",
	component: NameTips,
	args: { beforeEscape },
	render: () => (
		<div className="flex min-h-32 items-start justify-center gap-xs">
			<IconButton icon="search" size="desktop" aria-label="Search" shortcut="mod+k" />
			<IconButton icon="filter" size="desktop" aria-label="Filters" />
			<IconButton icon="add" size="desktop" aria-label="Add a meal" />
			<NameTips beforeEscape={beforeEscape} />
		</div>
	),
} satisfies Meta<typeof NameTips>

export default meta
type Story = StoryObj<typeof meta>

/** Rest a pointer on an icon and it says its name, with the key that does the same. */
export const OnHover: Story = {
	tags: ["visual"],
	play: async ({ canvas, userEvent }) => {
		const button = canvas.getByRole("button", { name: "Search" })
		// The real cursor reports in once as the story mounts under it, so rest on the icon until told.
		// Each try is a fresh rest, longer than the one the tip waits for.
		await waitFor(
			async () => {
				await userEvent.unhover(button)
				await userEvent.hover(button)
				await new Promise((rested) => setTimeout(rested, 600))
				await expect(within(document.body).getByText("Search")).toBeVisible()
			},
			{ timeout: 8000 },
		)
	},
}
