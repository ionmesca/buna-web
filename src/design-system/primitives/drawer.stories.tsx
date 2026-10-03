import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "./button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
	DrawerTrigger,
} from "./drawer"

const meta = {
	title: "Primitives/Drawer",
	component: Drawer,
} satisfies Meta<typeof Drawer>

export default meta
type Story = StoryObj<typeof meta>

/** The native ActionDrawer for Shopping: one action, a chosen units option, a footnote. */
function ShoppingDrawer({ defaultOpen }: { defaultOpen?: boolean }) {
	return (
		<Drawer defaultOpen={defaultOpen}>
			<DrawerTrigger render={<Button variant="chrome" size="icon" aria-label="More" />}>
				<Icon name="more" size="md" />
			</DrawerTrigger>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>Shopping</DrawerTitle>
				</DrawerHeader>
				<DrawerSection>
					<Button variant="row">
						Share list
						<Icon name="share" className="text-label-secondary" />
					</Button>
				</DrawerSection>
				<section aria-labelledby="units-label" className="flex flex-col gap-sm">
					<h3 id="units-label" className="px-lg text-subtitle-strong text-label-secondary">
						Units
					</h3>
					<DrawerSection>
						<Button variant="row" aria-pressed="true">
							Metric
							<Icon name="check" className="text-action-affirmative" />
						</Button>
						<Button variant="row" aria-pressed="false">
							US
						</Button>
					</DrawerSection>
					<DrawerDescription className="px-lg text-footnote">
						New items use this system.
					</DrawerDescription>
				</section>
				<DrawerFooter />
			</DrawerContent>
		</Drawer>
	)
}

/** Open on the bottom edge, over the scrim. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <ShoppingDrawer defaultOpen />,
	play: async () => {
		const body = within(document.body)
		await expect(await body.findByRole("dialog", { name: "Shopping" })).toBeVisible()
	},
}

/** Keyboard: Enter opens, Esc closes, focus returns to the ⋯. The ✕ closes too. */
export const KeyboardFlow: Story = {
	render: () => <ShoppingDrawer />,
	play: async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "More" })
		trigger.focus()
		await userEvent.keyboard("{Enter}")
		const body = within(document.body)
		await body.findByRole("dialog", { name: "Shopping" })
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("dialog")).not.toBeInTheDocument())
		await waitFor(() => expect(trigger).toHaveFocus())
		await userEvent.click(trigger)
		await userEvent.click(await body.findByRole("button", { name: "Close" }))
		await waitFor(() => expect(body.queryByRole("dialog")).not.toBeInTheDocument())
	},
}
