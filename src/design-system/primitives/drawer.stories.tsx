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

/** A long list between a header and a main button that stay put. */
function PickDrawer() {
	return (
		<Drawer defaultOpen>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>Add recipes</DrawerTitle>
				</DrawerHeader>
				<DrawerSection className="shrink-0">
					{Array.from({ length: 30 }, (_, i) => `Recipe ${i + 1}`).map((name) => (
						<Button key={name} variant="row">
							{name}
						</Button>
					))}
				</DrawerSection>
				<DrawerFooter>
					<Button variant="affirmative" size="block">
						Add
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	)
}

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
							<Icon name="check" className="text-selection-mark" />
						</Button>
						<Button variant="row" aria-pressed="false">
							US
						</Button>
					</DrawerSection>
					<DrawerDescription className="px-lg text-footnote">
						New items use this system.
					</DrawerDescription>
				</section>
			</DrawerContent>
		</Drawer>
	)
}

/** A picture across the top: the ✕ on it, the title under it, corners as the sheet's own. */
export const Pictured: Story = {
	tags: ["visual"],
	render: () => (
		<Drawer defaultOpen>
			<DrawerContent>
				<DrawerHeader
					picture={<div aria-hidden className="aspect-video w-full rounded-t-panel bg-muted" />}
				>
					<DrawerTitle>Shopping</DrawerTitle>
					<DrawerDescription>New items use this system.</DrawerDescription>
				</DrawerHeader>
			</DrawerContent>
		</Drawer>
	),
	play: async () => {
		const body = within(document.body)
		const sheet = await body.findByRole("dialog", { name: "Shopping" })
		await waitFor(() => expect(sheet).toBeVisible())
		await expect(body.getByRole("button", { name: "Close" })).toBeVisible()
	},
}

/** Open on the bottom edge, over the scrim. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <ShoppingDrawer defaultOpen />,
	play: async () => {
		const body = within(document.body)
		const popup = await body.findByRole("dialog", { name: "Shopping" })
		await waitFor(() => expect(popup).toBeVisible())
	},
}

/** More than fits: the rows scroll under the title, and the main button stays in sight. */
export const LongList: Story = {
	tags: ["visual"],
	render: () => <PickDrawer />,
	play: async () => {
		const body = within(document.body)
		const last = await body.findByRole("button", { name: "Recipe 30" })
		last.scrollIntoView()
		await waitFor(() => expect(body.getByRole("heading", { name: "Add recipes" })).toBeVisible())
		await expect(body.getByRole("button", { name: "Add" })).toBeVisible()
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
