import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent, waitFor } from "storybook/test"
import { SkeletonBlock, SkeletonCard, SkeletonGate, SkeletonRow, SkeletonText } from "./Skeleton"

const meta = {
	title: "Components/Skeleton",
	component: SkeletonBlock,
	args: { className: "h-md w-40" },
} satisfies Meta<typeof SkeletonBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Block: Story = {}

/** Text, a list row and the recipe grid (two columns, 4:3 cards, native RecipeGridSkeleton). */
export const Shapes: Story = {
	tags: ["visual"],
	render: () => (
		<div className="flex max-w-120 flex-col gap-xxl">
			<SkeletonText lines={3} />
			<div className="flex flex-col">
				<SkeletonRow />
				<SkeletonRow />
				<SkeletonRow />
			</div>
			<div className="grid grid-cols-2 gap-x-md gap-y-xl">
				{Array.from({ length: 4 }, (_, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: placeholder cards have no identity
					<SkeletonCard key={i} />
				))}
			</div>
		</div>
	),
	play: async ({ canvasElement }) => {
		// Hidden from assistive tech: nothing to read, only the shape of what is coming.
		for (const block of canvasElement.querySelectorAll("[data-skeleton]"))
			await expect(block.closest("[aria-hidden='true']")).not.toBeNull()
	},
}

const MEALS = ["Tomato rice with crispy chickpeas", "Miso salmon", "Lentil soup"]

function GateDemo({ delay }: { delay: number }) {
	const [loading, setLoading] = useState(false)
	const [run, setRun] = useState(0)
	const load = () => {
		setRun((r) => r + 1)
		setLoading(true)
		setTimeout(() => setLoading(false), delay)
	}
	return (
		<div className="flex max-w-120 flex-col gap-md">
			<button
				type="button"
				onClick={load}
				className="self-start rounded-capsule bg-card px-lg py-sm text-subtitle-strong text-label-primary shadow-hairline"
			>
				Load ({delay} ms)
			</button>
			<SkeletonGate
				key={run}
				loading={loading}
				skeleton={MEALS.map((m) => <SkeletonRow key={m} />)}
			>
				<ul className="flex flex-col">
					{MEALS.map((m) => (
						<li
							key={m}
							className="flex min-h-(--touch-target) items-center text-body text-label-primary"
						>
							{m}
						</li>
					))}
				</ul>
			</SkeletonGate>
		</div>
	)
}

/** Slow data: nothing for 150 ms, the skeleton fades in, then the rows fade in. */
export const GateSlow: Story = {
	render: () => <GateDemo delay={1200} />,
	play: async ({ canvas, canvasElement }) => {
		await userEvent.click(canvas.getByRole("button", { name: /Load/ }))
		await expect(canvasElement.querySelector("[data-skeleton]")).toBeNull()
		await waitFor(() => expect(canvasElement.querySelector("[data-skeleton]")).not.toBeNull())
		await waitFor(() => expect(canvas.getByText("Miso salmon")).toBeVisible(), { timeout: 3000 })
	},
}

/** Fast data, inside the grace: the skeleton never shows. */
export const GateFast: Story = {
	render: () => <GateDemo delay={60} />,
	play: async ({ canvas, canvasElement }) => {
		await userEvent.click(canvas.getByRole("button", { name: /Load/ }))
		await waitFor(() => expect(canvas.getByText("Miso salmon")).toBeInTheDocument())
		await expect(canvasElement.querySelector("[data-skeleton]")).toBeNull()
	},
}
