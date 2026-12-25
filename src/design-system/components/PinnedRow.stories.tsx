import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, waitFor } from "storybook/test"
import { PinnedRow } from "./PinnedRow"
import { SegmentedTabs } from "./SegmentedTabs"

/** The phone's bar as ScreenFrame draws it (a design-system story cannot reach the shell), left at the
 *  top or already scrolled. */
function Room({ scrolled }: { scrolled?: boolean }) {
	const [tab, setTab] = useState<"groceries" | "pantry">("groceries")
	return (
		<div className="bg-background">
			<header
				data-top-bar="room"
				data-scrolled={scrolled || undefined}
				className="sticky top-0 z-20 flex min-h-(--top-bar-height) items-center bg-background px-xl"
			>
				<h1 className="text-title text-label-primary">Shopping</h1>
				<div aria-hidden="true" className="scroll-edge edge-fade-top" />
			</header>
			<PinnedRow className="px-xl pb-md">
				<SegmentedTabs
					aria-label="Shopping views"
					items={[
						{ value: "groceries", label: "Groceries" },
						{ value: "pantry", label: "Pantry" },
					]}
					value={tab}
					onValueChange={setTab}
				/>
			</PinnedRow>
			<ul className="px-xl">
				{Array.from({ length: 30 }, (_, i) => `Row ${i + 1}`).map((row) => (
					<li key={row} className="flex h-15 items-center text-row-title text-label-primary">
						{row}
					</li>
				))}
			</ul>
		</div>
	)
}

const meta = {
	title: "Components/PinnedRow",
	component: PinnedRow,
	args: { children: null },
	globals: { density: "comfortable", viewport: { value: "phone", isRotated: false } },
} satisfies Meta<typeof PinnedRow>

export default meta
type Story = StoryObj<typeof meta>

/** The page at its top: the first row stands clear and crisp. */
export const AtRest: Story = { tags: ["visual"], render: () => <Room /> }

/** Scrolled: the tabs stay under the title and the rows dissolve under them. */
export const Scrolled: Story = {
	tags: ["visual"],
	render: () => <Room scrolled />,
	play: async ({ canvas }) => {
		window.scrollTo(0, 400)
		await waitFor(() => expect(window.scrollY).toBeGreaterThan(300))
		const title = canvas.getByRole("heading", { name: "Shopping" }).parentElement
		const tabs = canvas.getByRole("tablist")
		await expect(tabs.getBoundingClientRect().top).toBeGreaterThanOrEqual(
			(title?.getBoundingClientRect().bottom ?? 0) - 1,
		)
		await expect(canvas.getByText("Row 1").getBoundingClientRect().bottom).toBeLessThan(0)
	},
}
