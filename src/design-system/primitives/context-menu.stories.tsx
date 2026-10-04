import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fireEvent, waitFor, within } from "storybook/test"
import { Icon } from "../icons/Icon"
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuIcon,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "./context-menu"

const meta = {
	title: "Primitives/ContextMenu",
	component: ContextMenu,
} satisfies Meta<typeof ContextMenu>

export default meta
type Story = StoryObj<typeof meta>

function PantryRowMenu() {
	return (
		<div className="flex min-h-80 items-start justify-center pt-sm">
			<ContextMenu>
				<ContextMenuTrigger className="flex min-h-(--touch-target) w-72 items-center rounded-row bg-card px-lg text-body shadow-hairline">
					Olive oil
				</ContextMenuTrigger>
				<ContextMenuContent>
					<ContextMenuItem>
						Move to Usually have
						<ContextMenuIcon>
							<Icon name="arrowDownCircle" />
						</ContextMenuIcon>
					</ContextMenuItem>
					<ContextMenuSeparator />
					<ContextMenuItem variant="destructive">
						Remove
						<ContextMenuIcon>
							<Icon name="delete" />
						</ContextMenuIcon>
					</ContextMenuItem>
				</ContextMenuContent>
			</ContextMenu>
		</div>
	)
}

/** Right-click opens the row's verbs at the pointer; the destructive row is last, in error ink. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <PantryRowMenu />,
	play: async ({ canvas }) => {
		fireEvent.contextMenu(canvas.getByText("Olive oil"), { clientX: 120, clientY: 40 })
		const body = within(document.body)
		const menu = await body.findByRole("menu")
		await waitFor(() => expect(menu).toBeVisible())
		await expect(body.getByRole("menuitem", { name: "Remove" })).toHaveAttribute(
			"data-variant",
			"destructive",
		)
	},
}

/** Keyboard: arrows move through the rows and Esc closes the menu. */
export const KeyboardFlow: Story = {
	render: () => <PantryRowMenu />,
	play: async ({ canvas, userEvent }) => {
		fireEvent.contextMenu(canvas.getByText("Olive oil"), { clientX: 120, clientY: 40 })
		const body = within(document.body)
		const menu = await body.findByRole("menu")
		await waitFor(() => expect(menu).toBeVisible())
		await userEvent.keyboard("{ArrowDown}")
		await waitFor(() =>
			expect(body.getByRole("menuitem", { name: "Move to Usually have" })).toHaveFocus(),
		)
		await userEvent.keyboard("{ArrowDown}")
		await expect(body.getByRole("menuitem", { name: "Remove" })).toHaveFocus()
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument())
	},
}
