import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Skeleton } from "./skeleton"

const meta = {
	title: "Primitives/Skeleton",
	component: Skeleton,
} satisfies Meta<typeof Skeleton>

export default meta
type Story = StoryObj<typeof meta>

/** A recipe card and two rows loading. The container carries `aria-busy`. */
export const Overview: Story = {
	tags: ["visual"],
	render: () => (
		<section
			aria-busy="true"
			aria-label="Loading recipes"
			className="flex max-w-sm flex-col gap-lg"
		>
			<div className="flex flex-col gap-sm">
				<Skeleton className="aspect-4/3 w-full rounded-card" />
				<Skeleton className="h-4 w-3/4 rounded-xs" />
				<Skeleton className="h-3 w-1/3 rounded-xs" />
			</div>
			{[0, 1].map((row) => (
				<div key={row} className="flex items-center gap-md">
					<Skeleton className="size-10 shrink-0 rounded-chip" />
					<div className="flex flex-1 flex-col gap-xs">
						<Skeleton className="h-3.5 w-2/3 rounded-xs" />
						<Skeleton className="h-3 w-1/4 rounded-xs" />
					</div>
				</div>
			))}
		</section>
	),
	play: async ({ canvasElement }) => {
		const blocks = canvasElement.querySelectorAll('[data-slot="skeleton"]')
		for (const block of blocks) await expect(block).toHaveAttribute("aria-hidden", "true")
	},
}
