import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"
import { Button } from "./button"
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "./dialog"
import { Input } from "./input"

const meta = {
	title: "Primitives/Dialog",
	component: Dialog,
} satisfies Meta<typeof Dialog>

export default meta
type Story = StoryObj<typeof meta>

function AddMealDialog({ defaultOpen }: { defaultOpen?: boolean }) {
	return (
		<Dialog defaultOpen={defaultOpen}>
			<DialogTrigger render={<Button variant="ordinary" />}>Add a meal</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Add a meal</DialogTitle>
					<DialogDescription>Pick a day and a dish. The agent fills the rest.</DialogDescription>
				</DialogHeader>
				<div className="flex flex-col gap-xs text-footnote text-label-secondary">
					<label htmlFor="dish">Dish</label>
					<Input id="dish" placeholder="Lemon chicken with rice" />
				</div>
				<DialogFooter>
					<DialogClose render={<Button variant="affirmative" size="block" />}>
						Add to plan
					</DialogClose>
					<DialogClose render={<Button variant="quiet" />}>Cancel</DialogClose>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

/** Open: the one sheet on the phone, 448 px wide on desktop, the main button first. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <AddMealDialog defaultOpen />,
	play: async () => {
		const body = within(document.body)
		const popup = await body.findByRole("dialog", { name: "Add a meal" })
		await waitFor(() => expect(popup).toBeVisible())
	},
}

/** Keyboard: Enter opens, focus moves in, Esc closes, focus returns to the trigger. */
export const KeyboardFlow: Story = {
	render: () => <AddMealDialog />,
	play: async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "Add a meal" })
		trigger.focus()
		await userEvent.keyboard("{Enter}")
		const body = within(document.body)
		const dialog = await body.findByRole("dialog", { name: "Add a meal" })
		await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("dialog")).not.toBeInTheDocument())
		await waitFor(() => expect(trigger).toHaveFocus())
	},
}
