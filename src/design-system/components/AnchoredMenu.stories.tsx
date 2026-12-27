import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { Button } from "../primitives/button"
import { AnchoredMenu } from "./AnchoredMenu"

const meta = {
	title: "Components/AnchoredMenu",
	component: AnchoredMenu,
	args: { label: "Attach", sections: [], open: false, onOpenChange: () => {} },
} satisfies Meta<typeof AnchoredMenu>
export default meta
type Story = StoryObj<typeof meta>

function Attach() {
	const [open, setOpen] = useState(false)
	const rows = [
		{ label: "Ask about a photo", icon: "camera" as const, onSelect: () => {} },
		{ label: "Import recipe", icon: "link" as const, onSelect: () => {} },
	]
	return (
		<div className="flex min-h-60 items-end justify-center">
			<Button onClick={() => setOpen(true)}>Attach</Button>
			<AnchoredMenu
				label="Attach"
				open={open}
				onOpenChange={setOpen}
				side="top"
				sections={[{ rows }]}
			/>
		</div>
	)
}

/** The rest of its states are under Components/AdaptiveMenu, which screens use. */
export const Open: Story = {
	globals: { density: "compact", viewport: { value: "desktop", isRotated: false } },
	render: () => <Attach />,
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Attach" }))
		const menu = await screen.findByRole("menu")
		await waitFor(() => expect(menu.getAnimations({ subtree: true })).toHaveLength(0))
	},
}
