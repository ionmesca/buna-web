import type { Meta, StoryObj } from "@storybook/react-vite"
import { useEffect, useState } from "react"
import { expect, fn, waitFor, within } from "storybook/test"
import { Button } from "../primitives/button"
import { createToaster, showToast, Toaster } from "./Toast"

const meta = {
	title: "Components/Toast",
	component: Toaster,
	parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Toaster>

export default meta
type Story = StoryObj<typeof meta>

/** A toast that stays put (no timer) so the face can be inspected. */
function Pinned({ action }: { action?: boolean }) {
	const [manager] = useState(() => createToaster())
	useEffect(() => {
		const id = manager(action ? "Recipe archived" : "Added to your plan", {
			duration: Number.POSITIVE_INFINITY,
			data: action ? { label: "Undo", onAction: () => {} } : undefined,
		})
		return () => void manager.dismiss(id)
	}, [manager, action])
	return <Toaster toaster={manager} />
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
	const [manager] = useState(() => createToaster())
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
			<Toaster toaster={manager} />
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
	const [manager] = useState(() => createToaster())
	const show = (message: string) =>
		showToast({ message, actionLabel: "Undo", onAction: () => {} }, manager)
	return (
		<div className="flex min-h-dvh items-start gap-sm p-xl">
			<Button onClick={() => show("Recipe archived")}>Archive</Button>
			<Button onClick={() => show("Meal removed")}>Remove</Button>
			<Toaster toaster={manager} />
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
