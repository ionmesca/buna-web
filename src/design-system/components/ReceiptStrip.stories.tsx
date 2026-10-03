import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent, waitFor } from "storybook/test"
import { ReceiptStrip } from "./ReceiptStrip"

const meta = {
	title: "Components/ReceiptStrip",
	component: ReceiptStrip,
	args: {
		summary: "Fri dinner · Tomato rice with crispy chickpeas",
		onUndo: () => {},
		onDismiss: () => {},
	},
} satisfies Meta<typeof ReceiptStrip>

export default meta
type Story = StoryObj<typeof meta>

export const WithUndo: Story = {
	play: async ({ canvas }) => {
		const strip = canvas.getByRole("group", { name: /Change: Fri dinner/ })
		// It enters with a fade, so wait for it to land.
		await waitFor(() => expect(strip).toBeVisible())
		await expect(canvas.getByRole("button", { name: "Undo" })).toBeVisible()
		await expect(canvas.getByRole("button", { name: "Dismiss" })).toBeVisible()
	},
}

const noop = () => {}

/** With Undo, while undoing, and an un-undoable change (no Undo), as the list's first row. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-120 flex-col gap-lg">
			<ReceiptStrip
				summary="Fri dinner · Tomato rice with crispy chickpeas"
				onUndo={noop}
				onDismiss={noop}
			/>
			<ReceiptStrip summary="Added basil · Shopping" onUndo={noop} undoing onDismiss={noop} />
			<ReceiptStrip summary="Cleared your list" onDismiss={noop} />
		</div>
	),
}

const RECEIPTS = ["Fri dinner · Miso salmon", "Sat lunch · Lentil soup"]

function InList() {
	const [index, setIndex] = useState<number | null>(0)
	return (
		<div className="flex max-w-120 flex-col gap-sm">
			<button
				type="button"
				onClick={() => setIndex((i) => ((i ?? -1) + 1) % RECEIPTS.length)}
				className="self-start rounded-capsule bg-card px-lg py-sm text-subtitle-strong text-label-primary shadow-hairline"
			>
				Newer receipt
			</button>
			<ul className="flex flex-col gap-xs">
				{index !== null ? (
					<li key={RECEIPTS[index]}>
						<ReceiptStrip
							summary={RECEIPTS[index] ?? ""}
							onUndo={noop}
							onDismiss={() => setIndex(null)}
						/>
					</li>
				) : null}
				{["Miso salmon", "Lentil soup", "Tomato rice"].map((meal) => (
					<li
						key={meal}
						className="flex min-h-(--touch-target) items-center px-md text-body text-label-primary"
					>
						{meal}
					</li>
				))}
			</ul>
		</div>
	)
}

/** In flow as the first row: a newer receipt replaces it and enters again; ✕ removes it. */
export const InAList: Story = {
	render: () => <InList />,
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Newer receipt" }))
		await waitFor(() => expect(canvas.getByRole("group", { name: /Sat lunch/ })).toBeVisible())
		await userEvent.click(canvas.getByRole("button", { name: "Dismiss" }))
		await waitFor(() => expect(canvas.queryByRole("group", { name: /Change:/ })).toBeNull())
	},
}
