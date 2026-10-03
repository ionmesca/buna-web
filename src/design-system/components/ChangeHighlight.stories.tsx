import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent, waitFor } from "storybook/test"
import { ChangeHighlight } from "./ChangeHighlight"

const meta = {
	title: "Components/ChangeHighlight",
	component: ChangeHighlight,
	args: { active: true, children: null },
} satisfies Meta<typeof ChangeHighlight>

export default meta
type Story = StoryObj<typeof meta>

const ROWS = ["Miso salmon", "Tomato rice with crispy chickpeas", "Lentil soup"]

function Row({ title }: { title: string }) {
	return (
		<div className="flex min-h-(--touch-target) items-center px-xl text-body text-label-primary">
			{title}
		</div>
	)
}

/** Never alone: three rows, the middle one washed, so the contrast with its neighbours shows. */
export const Active: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-120 flex-col bg-background py-sm">
			{ROWS.map((title, i) => (
				<ChangeHighlight key={title} active={i === 1}>
					<Row title={title} />
				</ChangeHighlight>
			))}
		</div>
	),
}

/** On cards too: the wash separates from the card ground in both themes. */
export const OnCard: Story = {
	render: () => (
		<div className="flex max-w-120 flex-col rounded-card bg-card py-sm [box-shadow:var(--shadow-hairline),var(--shadow-top-light)]">
			{ROWS.map((title, i) => (
				<ChangeHighlight key={title} active={i === 1}>
					<Row title={title} />
				</ChangeHighlight>
			))}
		</div>
	),
}

function Retarget() {
	const [changedAt, setChangedAt] = useState<number | null>(null)
	return (
		<div className="flex max-w-120 flex-col gap-md">
			<button
				type="button"
				onClick={() => setChangedAt(performance.now())}
				className="self-start rounded-capsule bg-card px-lg py-sm text-subtitle-strong text-label-primary shadow-hairline"
			>
				Change the middle row
			</button>
			<div className="flex flex-col">
				<Row title={ROWS[0] ?? ""} />
				<ChangeHighlight changedAt={changedAt}>
					<Row title={ROWS[1] ?? ""} />
				</ChangeHighlight>
				<Row title={ROWS[2] ?? ""} />
			</div>
		</div>
	)
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A second change during the hold keeps the wash lit and restarts the hold from the latest
 * change; it settles 2.2 s after the last one. */
export const Retargets: Story = {
	render: () => <Retarget />,
	play: async ({ canvas, canvasElement }) => {
		const wash = () => canvasElement.querySelector("[data-change-highlight]")
		const change = canvas.getByRole("button", { name: "Change the middle row" })
		await expect(wash()).toHaveAttribute("data-state", "off")
		await userEvent.click(change)
		await expect(wash()).toHaveAttribute("data-state", "on")
		await sleep(1500)
		await userEvent.click(change)
		await sleep(1500)
		// 3 s after the first change, 1.5 s after the second: still lit.
		await expect(wash()).toHaveAttribute("data-state", "on")
		await waitFor(() => expect(wash()).toHaveAttribute("data-state", "off"), { timeout: 2000 })
	},
}

function Clears() {
	const [key, setKey] = useState<number | null>(null)
	return (
		<div className="flex flex-col gap-sm">
			<ChangeHighlight changedAt={key}>
				<p className="px-lg py-sm text-body">Lemony chickpea stew</p>
			</ChangeHighlight>
			<button type="button" onClick={() => setKey(Date.now())}>
				Change
			</button>
			<button type="button" onClick={() => setKey(null)}>
				Clear key
			</button>
		</div>
	)
}

/** Clearing the key during the hold leaves the hold running: the wash still settles. */
export const ClearedKeyStillSettles: Story = {
	render: () => <Clears />,
	play: async ({ canvas, canvasElement }) => {
		const wash = () => canvasElement.querySelector("[data-change-highlight]")
		await userEvent.click(canvas.getByRole("button", { name: "Change" }))
		await expect(wash()).toHaveAttribute("data-state", "on")
		await userEvent.click(canvas.getByRole("button", { name: "Clear key" }))
		await waitFor(() => expect(wash()).toHaveAttribute("data-state", "off"), { timeout: 3500 })
	},
}
