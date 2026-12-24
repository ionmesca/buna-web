import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, waitFor, within } from "storybook/test"
import { Button } from "../primitives/button"
import { ConfirmDialog, type ConfirmDialogProps } from "./ConfirmDialog"

type Args = Omit<ConfirmDialogProps, "open" | "onOpenChange"> & { initiallyOpen: boolean }

/** Owns the open state and a trigger, so a story can open and close it for real. */
function Harness({ initiallyOpen, ...props }: Args) {
	const [open, setOpen] = useState(initiallyOpen)
	return (
		<>
			<Button variant="ordinary" onClick={() => setOpen(true)}>
				Open confirm
			</Button>
			<ConfirmDialog {...props} open={open} onOpenChange={setOpen} />
		</>
	)
}

const meta = {
	title: "Components/ConfirmDialog",
	component: Harness,
	args: {
		title: "Remove recipe?",
		description: "This takes it out of your household's library. The agent stops planning from it.",
		confirmLabel: "Remove from library",
		tone: "destructive",
		dismiss: "cancel",
		onConfirm: fn(),
		initiallyOpen: true,
	},
} satisfies Meta<typeof Harness>

export default meta
type Story = StoryObj<typeof meta>

/** Destructive confirm with Cancel (native ActionDrawer confirm). */
export const Destructive: Story = {
	tags: ["visual"],
	play: async () => {
		const body = within(document.body)
		const dialog = await body.findByRole("alertdialog", { name: "Remove recipe?" })
		// It fades in, so it is there a moment before it can be seen.
		await waitFor(() => expect(dialog).toBeVisible())
		// Enter must never delete: the ✕ takes first focus, not the destructive row.
		await waitFor(() => expect(body.getByRole("button", { name: "Close" })).toHaveFocus())
		await expect(body.getByRole("button", { name: "Cancel" })).toBeVisible()
	},
}

/** Ordinary-ink confirm (native "Make owner"). */
export const Affirmative: Story = {
	args: {
		title: "Make Sam an owner?",
		description: "They can manage members, invites and the household alongside you.",
		confirmLabel: "Make owner",
		tone: "affirmative",
	},
}

/** One button; the ✕ is the only way out besides Esc (native delete-account drawer). */
export const OneButtonWithClose: Story = {
	args: {
		title: "Delete account?",
		description: "This permanently erases your account and all your data and can't be undone.",
		confirmLabel: "Delete everything",
		dismiss: "close",
	},
	play: async () => {
		const body = within(document.body)
		await body.findByRole("alertdialog", { name: "Delete account?" })
		await expect(body.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument()
		await waitFor(() => expect(body.getByRole("button", { name: "Close" })).toBeVisible())
	},
}

/** Keyboard: Enter opens, Esc cancels without confirming, focus returns to the trigger. */
export const EscapeCancels: Story = {
	args: { initiallyOpen: false },
	play: async ({ args, canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "Open confirm" })
		trigger.focus()
		await userEvent.keyboard("{Enter}")
		const body = within(document.body)
		await body.findByRole("alertdialog", { name: "Remove recipe?" })
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("alertdialog")).not.toBeInTheDocument())
		await expect(args.onConfirm).not.toHaveBeenCalled()
		await waitFor(() => expect(trigger).toHaveFocus())
	},
}

/** Confirming calls onConfirm once and closes. */
export const ConfirmCloses: Story = {
	play: async ({ args, userEvent }) => {
		const body = within(document.body)
		await userEvent.click(await body.findByRole("button", { name: "Remove from library" }))
		await expect(args.onConfirm).toHaveBeenCalled()
		await waitFor(() => expect(body.queryByRole("alertdialog")).not.toBeInTheDocument())
	},
}
