import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent, waitFor } from "storybook/test"
import { AckBar } from "./AckBar"

const meta = {
	title: "Components/AckBar",
	component: AckBar,
	args: { message: "Recipe archived" },
} satisfies Meta<typeof AckBar>

export default meta
type Story = StoryObj<typeof meta>

const noop = () => {}

export const MessageOnly: Story = {
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent("Recipe archived")
	},
}

/** Every state of both placements: message, + Undo, + working, + ✕. Undo is ordinary ink. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-120 flex-col items-start gap-lg">
			<AckBar message="Recipe archived" />
			<AckBar message="Removed basil" action={{ label: "Undo", onAction: noop }} />
			<AckBar message="Undoing…" action={{ label: "Undo", onAction: noop, working: true }} />
			<AckBar
				message="Planned Fri dinner and 3 more"
				action={{ label: "Undo", onAction: noop }}
				onDismiss={noop}
			/>
			<AckBar
				placement="anchored"
				aria-label="Change: Fri dinner"
				message="Fri dinner · Tomato rice with crispy chickpeas"
				action={{ label: "Undo", onAction: noop }}
				onDismiss={noop}
			/>
			<AckBar
				placement="anchored"
				aria-label="Change: cleared"
				message="Cleared your list"
				onDismiss={noop}
			/>
		</div>
	),
}

/** A long message truncates on one line; the verb never shrinks. */
export const LongMessage: Story = {
	render: () => (
		<div className="w-80">
			<AckBar
				message="Added tomatoes, basil, mozzarella, olive oil and 6 more to Shopping"
				action={{ label: "Undo", onAction: noop }}
			/>
		</div>
	),
}

function Lifecycle() {
	const [shown, setShown] = useState(true)
	const [leaving, setLeaving] = useState(false)
	const [undone, setUndone] = useState(0)
	const dismiss = () => {
		setLeaving(true)
		setTimeout(() => {
			setShown(false)
			setLeaving(false)
		}, 200)
	}
	return (
		<div className="flex min-h-40 flex-col items-start gap-lg">
			<button
				type="button"
				onClick={() => setShown(true)}
				className="rounded-capsule bg-card px-lg py-sm text-subtitle-strong text-label-primary shadow-hairline"
			>
				Show
			</button>
			<output className="tabular text-caption text-label-secondary">Undone {undone}</output>
			{shown ? (
				<AckBar
					message="Removed basil"
					data-ending-style={leaving ? "" : undefined}
					action={{
						label: "Undo",
						onAction: () => {
							setUndone((n) => n + 1)
							dismiss()
						},
					}}
					onDismiss={dismiss}
				/>
			) : null}
		</div>
	)
}

/** Enter rises 12 px on the snappy spring; exit fades down 6 px over 200 ms. Undo and ✕ are
 * separate, named buttons inside the bar. */
export const Interactive: Story = {
	render: () => <Lifecycle />,
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Undo" }))
		await expect(canvas.getByText("Undone 1")).toBeVisible()
		await waitFor(() => expect(canvas.queryByText("Removed basil")).toBeNull())
		await userEvent.click(canvas.getByRole("button", { name: "Show" }))
		await userEvent.click(canvas.getByRole("button", { name: "Dismiss" }))
		await waitFor(() => expect(canvas.queryByText("Removed basil")).toBeNull())
	},
}
