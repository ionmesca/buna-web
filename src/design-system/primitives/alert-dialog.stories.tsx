import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"
import {
	AlertDialog,
	AlertDialogClose,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "./alert-dialog"
import { Button } from "./button"

const meta = {
	title: "Primitives/AlertDialog",
	component: AlertDialog,
} satisfies Meta<typeof AlertDialog>

export default meta
type Story = StoryObj<typeof meta>

function SignOut({ defaultOpen }: { defaultOpen?: boolean }) {
	return (
		<AlertDialog defaultOpen={defaultOpen}>
			<AlertDialogTrigger render={<Button variant="ordinary" />}>Sign out</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Sign out of Buna?</AlertDialogTitle>
				</AlertDialogHeader>
				<AlertDialogDescription>
					Your household keeps everything. Sign in again to pick up where you left off.
				</AlertDialogDescription>
				<AlertDialogFooter>
					<AlertDialogClose variant="affirmative">Sign out</AlertDialogClose>
					<AlertDialogClose variant="quiet">Cancel</AlertDialogClose>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}

/** A custom-body confirm (screens normally use ConfirmDialog). */
export const Open: Story = {
	tags: ["visual"],
	render: () => <SignOut defaultOpen />,
	play: async () => {
		const body = within(document.body)
		await expect(await body.findByRole("alertdialog", { name: "Sign out of Buna?" })).toBeVisible()
	},
}

export const KeyboardFlow: Story = {
	render: () => <SignOut />,
	play: async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "Sign out" })
		await userEvent.click(trigger)
		const body = within(document.body)
		await body.findByRole("alertdialog")
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("alertdialog")).not.toBeInTheDocument())
		await waitFor(() => expect(trigger).toHaveFocus())
	},
}
