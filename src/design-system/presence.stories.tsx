import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { HoldOpen } from "./presence"
import { Button } from "./primitives/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "./primitives/drawer"

const meta = {
	title: "Foundations/HoldOpen",
	component: HoldOpen,
	args: { value: null, children: () => null },
} satisfies Meta<typeof HoldOpen>

export default meta
type Story = StoryObj<typeof meta>

/** The sheet exists only while a meal is chosen, and still slides in and out with that meal on it. */
export const SheetForAValue: Story = {
	render: function Render() {
		const [meal, setMeal] = useState<string | null>(null)
		return (
			<>
				<Button onClick={() => setMeal("Lentil soup")}>Open meal</Button>
				<HoldOpen value={meal}>
					{(title) => (
						<Drawer open onOpenChange={(open) => !open && setMeal(null)}>
							<DrawerContent>
								<DrawerHeader>
									<DrawerTitle>{title as string}</DrawerTitle>
								</DrawerHeader>
								<Button onClick={() => setMeal(null)}>Keep this meal</Button>
							</DrawerContent>
						</Drawer>
					)}
				</HoldOpen>
			</>
		)
	},
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Open meal" }))
		await waitFor(() => expect(screen.getByRole("dialog", { name: "Lentil soup" })).toBeVisible())
		await userEvent.click(await screen.findByRole("button", { name: "Keep this meal" }))
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
	},
}
