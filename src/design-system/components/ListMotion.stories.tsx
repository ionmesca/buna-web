import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent, waitFor } from "storybook/test"
import { Button } from "../primitives/button"
import { ListMotion, listItem } from "./ListMotion"

const meta = {
	title: "Components/ListMotion",
	component: ListMotion,
	args: { order: [], children: null },
} satisfies Meta<typeof ListMotion>

export default meta
type Story = StoryObj<typeof meta>

const FRUIT = ["Apples", "Lemons", "Pears", "Plums"]
const SHELF = ["Lentils", "Rice", "Tomatoes"]

/** Two sections: rows leave, come back where they were, and cross from one to the other. */
function TwoSections() {
	const [fruit, setFruit] = useState(FRUIT)
	const [shelf, setShelf] = useState(SHELF)
	const sections = [
		{ title: "Produce", rows: fruit },
		{ title: "Pantry", rows: shelf },
	]
	return (
		<div className="flex max-w-120 flex-col gap-md">
			<div className="flex flex-wrap gap-sm">
				<Button size="sm" onClick={() => setFruit((now) => now.filter((x) => x !== "Lemons"))}>
					Remove lemons
				</Button>
				<Button
					size="sm"
					onClick={() => {
						setFruit(FRUIT.filter((x) => !shelf.includes(x)))
						setShelf(shelf)
					}}
				>
					Undo
				</Button>
				<Button
					size="sm"
					onClick={() => {
						setFruit((now) => now.filter((x) => x !== "Apples"))
						setShelf((now) => [...now.filter((x) => x !== "Apples"), "Apples"])
					}}
				>
					Move apples
				</Button>
			</div>
			<ListMotion order={sections.flatMap(({ title, rows }) => [`#${title}`, ...rows])}>
				{sections.map(({ title, rows }) => (
					<section key={title} aria-label={title}>
						<h2
							{...listItem(`#${title}`)}
							className="px-xl pt-md pb-sm text-subtitle-strong text-label-primary"
						>
							{title}
						</h2>
						<ul>
							{rows.map((row) => (
								<li
									key={row}
									{...listItem(row)}
									className="flex min-h-(--touch-target) items-center px-xl text-row-title text-label-primary"
								>
									{row}
								</li>
							))}
						</ul>
					</section>
				))}
			</ListMotion>
		</div>
	)
}

export const Sections: Story = {
	render: () => <TwoSections />,
	play: async ({ canvas, canvasElement }) => {
		await userEvent.click(canvas.getByRole("button", { name: "Remove lemons" }))
		// Gone for a screen reader at once; only its picture is still leaving.
		await expect(canvas.queryByRole("listitem", { name: "Lemons" })).toBeNull()
		await userEvent.click(canvas.getByRole("button", { name: "Undo" }))
		await userEvent.click(canvas.getByRole("button", { name: "Move apples" }))
		const leaving = canvasElement.querySelector("[data-list-leaving]")
		await waitFor(() => expect(leaving).toBeEmptyDOMElement())
	},
}

/** Cards side by side fade where they stand while the others close up. */
function Cards() {
	const [cards, setCards] = useState([...FRUIT, ...SHELF])
	return (
		<div className="flex max-w-120 flex-col gap-md">
			<Button size="sm" className="self-start" onClick={() => setCards((now) => now.slice(1))}>
				Remove the first
			</Button>
			<ListMotion order={cards} layout="grid">
				<ul className="grid grid-cols-3 gap-md">
					{cards.map((card) => (
						<li
							key={card}
							{...listItem(card)}
							className="card-surface p-lg text-row-title text-label-primary"
						>
							{card}
						</li>
					))}
				</ul>
			</ListMotion>
		</div>
	)
}

export const Grid: Story = { render: () => <Cards /> }
