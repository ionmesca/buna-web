import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { ProgressRing } from "./ProgressRing"

const meta = {
	title: "Components/ProgressRing",
	component: ProgressRing,
	args: { done: 3, total: 8, label: "Produce" },
} satisfies Meta<typeof ProgressRing>

export default meta
type Story = StoryObj<typeof meta>

/** Labelled: a progressbar with its count as value text. */
export const Labelled: Story = {
	args: { done: 3, total: 8, scale: "section", label: "Produce" },
	play: async ({ canvas }) => {
		const ring = canvas.getByRole("progressbar", { name: "Produce" })
		await expect(ring).toHaveAttribute("aria-valuetext", "3 of 8")
	},
}

function Caption({ children }: { children: string }) {
	return <span className="text-caption text-label-secondary">{children}</span>
}

/** A line's own check (row) and a section's share (section, lighter), every state. Silent:
 * the count beside each ring is what a screen reader hears. */
export const States: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex flex-col gap-lg">
			<div className="flex flex-wrap items-center gap-sm">
				<Caption>row</Caption>
				<ProgressRing done={0} total={1} />
				<ProgressRing done={1} total={1} />
			</div>
			<div className="flex flex-wrap items-center gap-sm">
				<Caption>section</Caption>
				{[0, 7, 15, 16].map((done) => (
					<span key={done} className="flex flex-col items-center">
						<ProgressRing done={done} total={16} scale="section" />
						<span className="tabular text-caption text-label-secondary">{done}/16</span>
					</span>
				))}
			</div>
			<div className="flex flex-wrap items-center gap-sm">
				<Caption>steps</Caption>
				{[0, 3, 5].map((done) => (
					<span key={done} className="flex flex-col items-center">
						<ProgressRing done={done} total={5} scale="steps" />
						<span className="tabular text-caption text-label-secondary">{done}/5</span>
					</span>
				))}
				<Caption>in an icon's box</Caption>
				{[0, 3, 5].map((done) => (
					<ProgressRing key={done} done={done} total={5} scale="steps" fit="icon" />
				))}
			</div>
		</div>
	),
}

function Live() {
	const [done, setDone] = useState(0)
	const total = 4
	return (
		<div className="flex items-center gap-md">
			<button
				type="button"
				onClick={() => setDone((d) => (d >= total ? 0 : d + 1))}
				className="flex items-center gap-xs rounded-row bg-card pr-md text-subtitle text-label-primary shadow-hairline"
			>
				<ProgressRing done={done} total={total} scale="section" />
				<span className="tabular">
					Produce, {done} of {total} checked
				</span>
			</button>
			<button
				type="button"
				onClick={() => setDone((d) => (d >= 1 ? 0 : 1))}
				aria-pressed={done >= 1}
				className="flex items-center rounded-row bg-card pr-md text-subtitle text-label-primary shadow-hairline"
			>
				<ProgressRing done={Math.min(done, 1)} total={1} />
				<span>Basil</span>
			</button>
		</div>
	)
}

/** Tap to advance: the arc runs on the progress spring, the disc fades in and the check
 * scales up from the badge scale. Tap fast and it retargets rather than restarting. */
export const Interactive: Story = {
	render: () => <Live />,
	play: async ({ canvas }) => {
		const section = canvas.getByRole("button", { name: /Produce/ })
		for (let i = 0; i < 4; i++) await userEvent.click(section)
		await expect(section).toHaveTextContent("4 of 4")
		await expect(section.querySelector("[data-state]")).toHaveAttribute("data-state", "complete")
	},
}
