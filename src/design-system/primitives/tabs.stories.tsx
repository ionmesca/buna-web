import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs"

const meta = {
	title: "Primitives/Tabs",
	component: Tabs,
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

function ShoppingTabs() {
	return (
		<Tabs defaultValue="groceries">
			<TabsList aria-label="Shopping">
				<TabsTrigger value="groceries">Groceries</TabsTrigger>
				<TabsTrigger value="pantry">Pantry</TabsTrigger>
				<TabsTrigger value="history" disabled>
					History
				</TabsTrigger>
			</TabsList>
			<TabsContent value="groceries" className="text-body text-label-primary">
				12 items for the next few days
			</TabsContent>
			<TabsContent value="pantry" className="text-body text-label-primary">
				Already in your pantry
			</TabsContent>
		</Tabs>
	)
}

/** The selection pill on the active tab; a disabled tab. */
export const Overview: Story = {
	tags: ["visual"],
	render: () => <ShoppingTabs />,
}

/** Arrow keys move between tabs; the pill follows. */
export const KeyboardFlow: Story = {
	render: () => <ShoppingTabs />,
	play: async ({ canvas, userEvent }) => {
		const groceries = canvas.getByRole("tab", { name: "Groceries" })
		groceries.focus()
		await userEvent.keyboard("{ArrowRight}")
		const pantry = canvas.getByRole("tab", { name: "Pantry" })
		await expect(pantry).toHaveFocus()
		await userEvent.keyboard("{Enter}")
		await expect(pantry).toHaveAttribute("aria-selected", "true")
		await expect(canvas.getByText("Already in your pantry")).toBeVisible()
	},
}
