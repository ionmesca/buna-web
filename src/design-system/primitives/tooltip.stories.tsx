import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "./button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip"

const meta = {
	title: "Primitives/Tooltip",
	component: Tooltip,
} satisfies Meta<typeof Tooltip>

export default meta
type Story = StoryObj<typeof meta>

function Toolbar({ open }: { open?: boolean }) {
	return (
		<TooltipProvider>
			<div className="flex min-h-32 items-end justify-center gap-sm">
				<Tooltip defaultOpen={open}>
					<TooltipTrigger render={<Button variant="quiet" size="icon-sm" aria-label="Search" />}>
						<Icon name="search" />
					</TooltipTrigger>
					<TooltipContent>
						Search <span className="opacity-70">⌘K</span>
					</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger render={<Button variant="quiet" size="icon-sm" aria-label="Filter" />}>
						<Icon name="filter" />
					</TooltipTrigger>
					<TooltipContent>Filter</TooltipContent>
				</Tooltip>
			</div>
		</TooltipProvider>
	)
}

/** Open: the ink capsule above its trigger. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <Toolbar open />,
	play: async () => {
		const tip = await within(document.body).findByText("Search")
		await waitFor(() => expect(tip).toBeVisible())
	},
}

/** Hover opens after the shared delay. */
export const OnHover: Story = {
	render: () => <Toolbar />,
	play: async ({ canvas, userEvent }) => {
		await userEvent.hover(canvas.getByRole("button", { name: "Filter" }))
		const tip = await within(document.body).findByText("Filter")
		await waitFor(() => expect(tip).toBeVisible())
	},
}
