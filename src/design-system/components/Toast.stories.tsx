import type { Meta, StoryObj } from "@storybook/react-vite"
import { useEffect, useState } from "react"
import { expect, fn, waitFor, within } from "storybook/test"
import { Button } from "../primitives/button"
import { createToastManager, showToast, Toaster } from "./Toast"

const meta = {
	title: "Components/Toast",
	component: Toaster,
	parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Toaster>

export default meta
type Story = StoryObj<typeof meta>

/** A toast that stays put (timeout 0) so the face can be inspected. */
function Pinned({ action }: { action?: boolean }) {
	const [manager] = useState(createToastManager)
	useEffect(() => {
		const id = manager.add({
			title: action ? "Recipe archived" : "Added to your plan",
			timeout: 0,
			data: action ? { action: { label: "Undo", onAction: () => {} } } : {},
		})
		return () => manager.close(id)
	}, [manager, action])
	return <Toaster toastManager={manager} />
}

/** With Undo: the floating acknowledgement above the bar (phone) or bottom centre (desktop). */
export const WithUndo: Story = {
	tags: ["visual"],
	render: () => (
		<div className="min-h-dvh">
			<Pinned action />
		</div>
	),
	play: async () => {
		const body = within(document.body)
		const region = await body.findByRole("region", { name: "Notifications" })
		await expect(region).toHaveAttribute("aria-live", "polite")
		await waitFor(() => expect(within(region).getByText("Recipe archived")).toBeVisible())
		await expect(within(region).getByRole("button", { name: "Undo" })).toBeVisible()
	},
}

export const MessageOnly: Story = {
	render: () => (
		<div className="min-h-dvh">
			<Pinned />
		</div>
	),
}

const onUndo = fn()

function Archive() {
	const [manager] = useState(createToastManager)
	return (
		<div className="flex min-h-dvh items-start p-xl">
			<Button
				variant="ordinary"
				onClick={() =>
					showToast({ message: "Recipe archived", actionLabel: "Undo", onAction: onUndo }, manager)
				}
			>
				Archive
			</Button>
			<Toaster toastManager={manager} />
		</div>
	)
}

/** An action shows the toast; Undo runs and dismisses it. */
export const UndoFlow: Story = {
	render: () => <Archive />,
	play: async ({ canvas, userEvent }) => {
		const body = within(document.body)
		await userEvent.click(canvas.getByRole("button", { name: "Archive" }))
		const message = await body.findByText("Recipe archived")
		await waitFor(() => expect(message).toBeVisible())
		await userEvent.click(body.getByRole("button", { name: "Undo" }))
		await expect(onUndo).toHaveBeenCalled()
		await waitFor(() => expect(body.queryByText("Recipe archived")).not.toBeInTheDocument())
	},
}

function TwoActions() {
	const [manager] = useState(createToastManager)
	const show = (message: string) =>
		showToast({ message, actionLabel: "Undo", onAction: () => {} }, manager)
	return (
		<div className="flex min-h-dvh items-start gap-sm p-xl">
			<Button onClick={() => show("Recipe archived")}>Archive</Button>
			<Button onClick={() => show("Meal removed")}>Remove</Button>
			<Toaster toastManager={manager} />
		</div>
	)
}

/** A newer toast replaces the older one: dismissing the newer never brings back a stale Undo. */
export const Replaces: Story = {
	render: () => <TwoActions />,
	play: async ({ canvas, userEvent }) => {
		const body = within(document.body)
		await userEvent.click(canvas.getByRole("button", { name: "Archive" }))
		await body.findByText("Recipe archived")
		await userEvent.click(canvas.getByRole("button", { name: "Remove" }))
		await body.findByText("Meal removed")
		await waitFor(() => expect(body.queryByText("Recipe archived")).not.toBeInTheDocument())
		await userEvent.click(body.getByRole("button", { name: "Undo" }))
		await waitFor(() => expect(body.queryByText("Meal removed")).not.toBeInTheDocument())
		await new Promise((r) => setTimeout(r, 400))
		await expect(body.queryByText("Recipe archived")).not.toBeInTheDocument()
	},
}
