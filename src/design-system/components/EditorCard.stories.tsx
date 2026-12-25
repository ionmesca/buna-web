import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { cn } from "../cn"
import { AddRow, EditorSection, FIELD_ROW, FIELD_TEXT, RemoveRow, ROWS } from "./EditorCard"

const meta = { title: "Components/EditorCard" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}

/** Rows with their fields, what stops a save beside the label, and an empty card. */
export const Cards: Story = {
	render: () => (
		<div className="flex max-w-120 flex-col gap-xxl">
			<EditorSection label="Ingredients">
				<ul className={ROWS}>
					{["2 aubergines", "3 tbsp olive oil"].map((line, index) => (
						<li key={line} className={cn(FIELD_ROW, "flex min-h-13 items-center gap-md px-lg")}>
							<input
								aria-label={`Ingredient ${index + 1}`}
								defaultValue={line}
								className={FIELD_TEXT}
							/>
							<RemoveRow name={`Ingredient ${index + 1}`} onRemove={nothing} />
						</li>
					))}
				</ul>
				<AddRow label="Add ingredient" first={false} onAdd={nothing} />
			</EditorSection>
			<EditorSection label="Steps" problem="Add at least one step">
				<AddRow label="Add step" first onAdd={nothing} />
			</EditorSection>
		</div>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent("Add at least one step")
	},
}
