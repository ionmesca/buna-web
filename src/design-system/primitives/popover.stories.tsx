import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "./button"
import {
	Popover,
	PopoverContent,
	PopoverDescription,
	PopoverHeader,
	PopoverTitle,
	PopoverTrigger,
} from "./popover"

const meta = {
	title: "Primitives/Popover",
	component: Popover,
} satisfies Meta<typeof Popover>

export default meta
type Story = StoryObj<typeof meta>

function ServingsPopover({ defaultOpen }: { defaultOpen?: boolean }) {
	return (
		<div className="flex min-h-64 items-start justify-center pt-sm">
			<Popover defaultOpen={defaultOpen}>
				<PopoverTrigger render={<Button variant="ordinary" size="sm" />}>
					<Icon name="members" />4 servings
				</PopoverTrigger>
				<PopoverContent>
					<PopoverHeader>
						<PopoverTitle>Servings</PopoverTitle>
						<PopoverDescription>Amounts on this page scale to fit.</PopoverDescription>
					</PopoverHeader>
					<div className="flex items-center justify-between gap-sm">
						<Button variant="ordinary" size="icon-sm" aria-label="Fewer servings">
							<Icon name="minus" />
						</Button>
						<span className="text-row-title tabular">4</span>
						<Button variant="ordinary" size="icon-sm" aria-label="More servings">
							<Icon name="add" />
						</Button>
					</div>
				</PopoverContent>
			</Popover>
		</div>
	)
}

/** Open: the floating card, scaled from its trigger. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <ServingsPopover defaultOpen />,
	play: async () => {
		const body = within(document.body)
		const popup = await body.findByRole("dialog", { name: "Servings" })
		await waitFor(() => expect(popup).toBeVisible())
	},
}

export const OpensAndCloses: Story = {
	render: () => <ServingsPopover />,
	play: async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "4 servings" })
		await userEvent.click(trigger)
		const body = within(document.body)
		await body.findByRole("dialog", { name: "Servings" })
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("dialog")).not.toBeInTheDocument())
		await waitFor(() => expect(trigger).toHaveFocus())
	},
}
