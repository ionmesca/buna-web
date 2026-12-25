import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, waitFor } from "storybook/test"
import { LineRows } from "./LineRows"
import { StepNumber } from "./StepNumber"

const meta = { title: "Components/LineRows" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

let made = 0
const WHY = "Worth a check: we're less sure about this"

function Steps({ start, doubted }: { start: string[]; doubted?: string }) {
	const [rows, setRows] = useState(start.map((text) => ({ key: text, text })))
	return (
		<div className="max-w-120">
			<LineRows
				label="Steps"
				noun="Step"
				mark={(index) => <StepNumber>{index + 1}</StepNumber>}
				rows={rows}
				blank={() => ({ key: `new-${++made}`, text: "" })}
				doubt={{ of: (row) => row.key === doubted, why: WHY }}
				onChange={setRows}
			/>
		</div>
	)
}

const STEPS = [
	"Char the aubergines over a flame until they collapse, turning them so every side blackens.",
	"Simmer the tomatoes with the cumin for 15 minutes.",
	"Season.",
]

/** The line in doubt stands on its wash, and its field says why. */
export const InDoubt: Story = {
	render: () => <Steps start={STEPS} doubted={STEPS[1]} />,
	play: async ({ canvas }) => {
		await expect(canvas.getByLabelText("Step 2")).toHaveAccessibleDescription(WHY)
		await expect(canvas.getByLabelText("Step 1")).not.toHaveAccessibleDescription()
	},
}

/** The first line in doubt keeps the card's corner. */
export const FirstInDoubt: Story = {
	render: () => <Steps start={STEPS} doubted={STEPS[0]} />,
}

/** Return opens the next line, Backspace in an empty one folds it away; the caret follows. */
export const Keys: Story = {
	render: () => <Steps start={["Season."]} />,
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByLabelText("Step 1"))
		await userEvent.keyboard("{Enter}")
		await waitFor(() => expect(canvas.getByLabelText("Step 2")).toHaveFocus())
		await userEvent.keyboard("{Backspace}")
		await waitFor(() => expect(canvas.getByLabelText("Step 1")).toHaveFocus())
		await expect(canvas.queryByLabelText("Step 2")).toBeNull()
	},
}

export const Empty: Story = { render: () => <Steps start={[]} /> }
