import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fireEvent, waitFor, within } from "storybook/test"
import { Icon } from "../icons/Icon"
import { Button } from "./button"
import {
	Menu,
	MenuContent,
	MenuContextTrigger,
	MenuGroup,
	MenuGroupLabel,
	MenuIcon,
	MenuItem,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuShortcut,
	MenuTrigger,
} from "./menu"

const meta = {
	title: "Primitives/Menu",
	component: Menu,
} satisfies Meta<typeof Menu>

export default meta
type Story = StoryObj<typeof meta>

function RecipeMenu({ defaultOpen }: { defaultOpen?: boolean }) {
	return (
		<div className="flex min-h-96 items-start justify-center pt-sm">
			<Menu defaultOpen={defaultOpen}>
				<MenuTrigger render={<Button variant="chrome" size="icon" aria-label="Recipe actions" />}>
					<Icon name="more" size="md" />
				</MenuTrigger>
				<MenuContent align="center">
					<MenuGroup>
						<MenuItem>
							Add to plan
							<MenuIcon>
								<Icon name="addToPlan" />
							</MenuIcon>
						</MenuItem>
						<MenuItem>
							Add to collection
							<MenuIcon>
								<Icon name="addToCollection" />
							</MenuIcon>
						</MenuItem>
						<MenuItem>
							Share
							<MenuShortcut>⇧S</MenuShortcut>
						</MenuItem>
						<MenuItem disabled>Edit recipe</MenuItem>
					</MenuGroup>
					<MenuSeparator />
					<MenuGroup>
						<MenuGroupLabel>Units</MenuGroupLabel>
						<MenuRadioGroup defaultValue="metric">
							<MenuRadioItem value="metric">Metric</MenuRadioItem>
							<MenuRadioItem value="us">US</MenuRadioItem>
						</MenuRadioGroup>
					</MenuGroup>
					<MenuSeparator />
					<MenuItem destructive>
						Remove from library
						<MenuIcon>
							<Icon name="delete" />
						</MenuIcon>
					</MenuItem>
				</MenuContent>
			</Menu>
		</div>
	)
}

/** Open: rows, a chosen option with the green mark, a disabled row, a destructive row last. */
export const Open: Story = {
	tags: ["visual"],
	render: () => <RecipeMenu defaultOpen />,
	play: async () => {
		const body = within(document.body)
		const popup = await body.findByRole("menu")
		await waitFor(() => expect(popup).toBeVisible())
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

function PantryRowMenu() {
	return (
		<div className="flex min-h-80 items-start justify-center pt-sm">
			<Menu>
				<MenuContextTrigger className="flex min-h-(--touch-target) w-72 items-center rounded-row bg-card px-lg text-body shadow-hairline">
					Olive oil
				</MenuContextTrigger>
				<MenuContent>
					<MenuItem>
						Move to Usually have
						<MenuIcon>
							<Icon name="arrowDownCircle" />
						</MenuIcon>
					</MenuItem>
					<MenuSeparator />
					<MenuItem destructive>
						Remove
						<MenuIcon>
							<Icon name="delete" />
						</MenuIcon>
					</MenuItem>
				</MenuContent>
			</Menu>
		</div>
	)
}

/** Right-click opens the row's verbs at the pointer; the destructive row is last, in error ink. */
export const OnRightClick: Story = {
	tags: ["visual"],
	render: () => <PantryRowMenu />,
	play: async ({ canvas }) => {
		fireEvent.contextMenu(canvas.getByText("Olive oil"), { clientX: 120, clientY: 40 })
		const body = within(document.body)
		const menu = await body.findByRole("menu")
		await waitFor(() => expect(menu).toBeVisible())
		await expect(body.getByRole("menuitem", { name: "Remove" })).toHaveAttribute("data-destructive")
	},
}

/** Keyboard: it starts on the first row, arrows move through the rows and Esc closes the menu. */
export const RightClickKeyboard: Story = {
	render: () => <PantryRowMenu />,
	play: async ({ canvas, userEvent }) => {
		fireEvent.contextMenu(canvas.getByText("Olive oil"), { clientX: 120, clientY: 40 })
		const body = within(document.body)
		const menu = await body.findByRole("menu")
		await waitFor(() => expect(menu).toBeVisible())
		await waitFor(() =>
			expect(body.getByRole("menuitem", { name: "Move to Usually have" })).toHaveFocus(),
		)
		await userEvent.keyboard("{ArrowDown}")
		await waitFor(() => expect(body.getByRole("menuitem", { name: "Remove" })).toHaveFocus())
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument())
	},
}
