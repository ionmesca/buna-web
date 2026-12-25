import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fireEvent, screen, waitFor } from "storybook/test"
import type { MenuSection } from "./AdaptiveMenu"
import { PointerMenu } from "./PointerMenu"

const meta = { title: "Components/PointerMenu" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const DISHES = ["Lentil curry", "Pizza night", "Bread, with no menu"]

function List() {
	const [did, setDid] = useState("")
	const sectionsFor = (dish: string): MenuSection[] =>
		dish === DISHES[2]
			? []
			: [
					{
						rows: [
							{
								label: "Add to plan",
								icon: "addToPlan",
								onSelect: () => setDid(`Planned ${dish}`),
							},
							{
								label: "In Want to Try",
								selected: true,
								onSelect: () => setDid(`Unfiled ${dish}`),
							},
							{
								label: "Delete",
								icon: "delete",
								destructive: true,
								onSelect: () => setDid(`Deleted ${dish}`),
							},
						],
					},
				]
	return (
		<PointerMenu sectionsFor={sectionsFor} className="min-h-96 max-w-80">
			<ul className="flex flex-col gap-md">
				{DISHES.map((dish) => (
					<li
						key={dish}
						data-menu-for={dish}
						className="rounded-row p-md text-body data-menu-open:bg-muted"
					>
						{dish}
					</li>
				))}
			</ul>
			<output className="block pt-md text-subtitle text-label-secondary">{did}</output>
		</PointerMenu>
	)
}

/** A right-click opens the menu of the row under it, which stays marked while the menu is up. */
export const Open: Story = {
	render: () => <List />,
	play: async ({ canvas }) => {
		fireEvent.contextMenu(canvas.getByText("Pizza night"), { clientX: 120, clientY: 90 })
		await waitFor(() => expect(screen.getByRole("menu")).toBeVisible())
		await expect(canvas.getByText("Pizza night")).toHaveAttribute("data-menu-open")
		await expect(canvas.getByText("Lentil curry")).not.toHaveAttribute("data-menu-open")
		await expect(screen.getByRole("menuitemcheckbox", { name: "In Want to Try" })).toBeChecked()
	},
}

/** A right-click takes no click away, even where the browser sends the next one on its own (Safari's
 * engine does, when it misses the button's release). */
export const RightClickKeepsClicks: Story = {
	render: () => <List />,
	play: async ({ canvas, userEvent }) => {
		const dish = canvas.getByText("Lentil curry")
		fireEvent.pointerDown(dish, { button: 2, buttons: 2, pointerType: "mouse" })
		fireEvent.contextMenu(dish, { clientX: 120, clientY: 40 })
		await waitFor(() => expect(screen.getByRole("menu")).toBeVisible())
		await userEvent.keyboard("{Escape}")
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
		await expect(fireEvent.click(dish, { detail: 1 })).toBe(true)
	},
}

/** A row acts for its own thing, and the mark goes with the menu. */
export const Choose: Story = {
	render: () => <List />,
	play: async ({ canvas, userEvent }) => {
		fireEvent.contextMenu(canvas.getByText("Lentil curry"), { clientX: 120, clientY: 40 })
		await userEvent.click(await screen.findByRole("menuitem", { name: "Add to plan" }))
		await expect(canvas.getByText("Planned Lentil curry")).toBeVisible()
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
		await expect(canvas.getByText("Lentil curry")).not.toHaveAttribute("data-menu-open")
	},
}

/** A right-click on another row takes the open menu there, rows and mark with it. */
export const MovesToAnother: Story = {
	render: () => <List />,
	play: async ({ canvas, userEvent }) => {
		fireEvent.contextMenu(canvas.getByText("Lentil curry"), { clientX: 120, clientY: 40 })
		await waitFor(() => expect(screen.getByRole("menu")).toBeVisible())
		fireEvent.contextMenu(canvas.getByText("Pizza night"), { clientX: 120, clientY: 90 })
		await waitFor(() => expect(canvas.getByText("Pizza night")).toHaveAttribute("data-menu-open"))
		await expect(canvas.getByText("Lentil curry")).not.toHaveAttribute("data-menu-open")
		await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }))
		await expect(canvas.getByText("Deleted Pizza night")).toBeVisible()
	},
}

/** Between the rows, and on one with nothing to offer, the browser keeps its own menu. */
export const NothingThere: Story = {
	render: () => <List />,
	play: async ({ canvas }) => {
		// fireEvent answers false when something held the browser's own menu back.
		await expect(fireEvent.contextMenu(canvas.getByRole("list"))).toBe(true)
		await expect(fireEvent.contextMenu(canvas.getByText(DISHES[2] as string))).toBe(true)
		await expect(screen.queryByRole("menu")).toBeNull()
	},
}
