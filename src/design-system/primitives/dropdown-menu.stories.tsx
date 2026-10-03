import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, waitFor, within } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "./button"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuTrigger,
} from "./dropdown-menu"

const meta = {
	title: "Primitives/DropdownMenu",
	component: DropdownMenu,
} satisfies Meta<typeof DropdownMenu>

export default meta
type Story = StoryObj<typeof meta>

function RecipeMenu({ defaultOpen }: { defaultOpen?: boolean }) {
	return (
		<div className="flex min-h-96 items-start justify-center pt-sm">
			<DropdownMenu defaultOpen={defaultOpen}>
				<DropdownMenuTrigger
					render={<Button variant="chrome" size="icon" aria-label="Recipe actions" />}
				>
					<Icon name="more" size="md" />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="center">
					<DropdownMenuGroup>
						<DropdownMenuItem>
							Add to plan
							<DropdownMenuIcon>
								<Icon name="addToPlan" />
							</DropdownMenuIcon>
						</DropdownMenuItem>
						<DropdownMenuItem>
							Add to collection
							<DropdownMenuIcon>
								<Icon name="addToCollection" />
							</DropdownMenuIcon>
						</DropdownMenuItem>
						<DropdownMenuItem>
							Share
							<DropdownMenuShortcut>⇧S</DropdownMenuShortcut>
						</DropdownMenuItem>
						<DropdownMenuItem disabled>Edit recipe</DropdownMenuItem>
					</DropdownMenuGroup>
					<DropdownMenuSeparator />
					<DropdownMenuGroup>
						<DropdownMenuLabel>Units</DropdownMenuLabel>
						<DropdownMenuRadioGroup defaultValue="metric">
							<DropdownMenuRadioItem value="metric">Metric</DropdownMenuRadioItem>
							<DropdownMenuRadioItem value="us">US</DropdownMenuRadioItem>
						</DropdownMenuRadioGroup>
					</DropdownMenuGroup>
					<DropdownMenuSeparator />
					<DropdownMenuItem variant="destructive">
						Remove from library
						<DropdownMenuIcon>
							<Icon name="delete" />
						</DropdownMenuIcon>
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	)
}

/** Open: rows, a chosen option with the green mark, a disabled row, a destructive row last. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <RecipeMenu defaultOpen />,
	play: async () => {
		const body = within(document.body)
		await expect(await body.findByRole("menu")).toBeVisible()
		await expect(body.getByRole("menuitemradio", { name: "Metric" })).toHaveAttribute(
			"aria-checked",
			"true",
		)
	},
}

/** Keyboard: Enter opens on the first row, arrows move, Esc closes back to the trigger. */
export const KeyboardFlow: Story = {
	render: () => <RecipeMenu />,
	play: async ({ canvas, userEvent }) => {
		const trigger = canvas.getByRole("button", { name: "Recipe actions" })
		trigger.focus()
		await userEvent.keyboard("{Enter}")
		const body = within(document.body)
		await body.findByRole("menu")
		await waitFor(() => expect(body.getByRole("menuitem", { name: "Add to plan" })).toHaveFocus())
		await userEvent.keyboard("{ArrowDown}")
		await expect(body.getByRole("menuitem", { name: "Add to collection" })).toHaveFocus()
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument())
		await waitFor(() => expect(trigger).toHaveFocus())
	},
}
