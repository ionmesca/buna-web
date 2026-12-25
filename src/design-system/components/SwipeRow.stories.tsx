import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, waitFor } from "storybook/test"
import { ListMotion, listItem } from "./ListMotion"
import { SwipeRow } from "./SwipeRow"

const meta = {
	title: "Components/SwipeRow",
	component: SwipeRow,
	args: { action: { label: "Remove", icon: "delete", onAction: () => {} }, children: null },
	globals: { viewport: { value: "phone", isRotated: false } },
} satisfies Meta<typeof SwipeRow>

export default meta
type Story = StoryObj<typeof meta>

/** Swipe a row left with a finger (or the browser's touch emulation): the list closes over it. */
function Shelf() {
	const [rows, setRows] = useState(["Lentils", "Rice", "Tomatoes"])
	return (
		<ListMotion order={rows}>
			<ul>
				{rows.map((row) => (
					<li key={row} {...listItem(row)}>
						<SwipeRow
							action={{
								label: "Remove",
								icon: "delete",
								onAction: () => setRows((now) => now.filter((other) => other !== row)),
							}}
						>
							<button
								type="button"
								className="press-row flex min-h-15 w-full items-center px-xl text-left text-row-title text-label-primary"
							>
								{row}
							</button>
						</SwipeRow>
					</li>
				))}
			</ul>
		</ListMotion>
	)
}

export const AtRest: Story = { render: () => <Shelf /> }

const finger = (target: Element, type: string, x: number, y: number) =>
	target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			pointerId: 1,
			pointerType: "touch",
			isPrimary: true,
			clientX: x,
			clientY: y,
		}),
	)

/** Let go past half of the button, it stays open. */
export const Open: Story = {
	render: () => <Shelf />,
	play: async ({ canvas }) => {
		// A made-up finger cannot be captured.
		Element.prototype.setPointerCapture = () => {}
		const row = canvas.getByRole("button", { name: "Rice" })
		const { right, top } = row.getBoundingClientRect()
		finger(row, "pointerdown", right - 40, top + 20)
		for (const by of [12, 40, 70, 100]) finger(row, "pointermove", right - 40 - by, top + 20)
		finger(row, "pointerup", right - 140, top + 20)
		await waitFor(() => expect(canvas.getByRole("button", { name: "Remove" })).toBeVisible())
	},
}
