import type { Meta, StoryObj } from "@storybook/react-vite"
import { StepNumber } from "./StepNumber"

const meta = { title: "Components/StepNumber", component: StepNumber } satisfies Meta<
	typeof StepNumber
>
export default meta

/** One and two figures share one chip. */
export const Numbers: StoryObj = {
	render: () => (
		<div className="flex gap-md">
			<StepNumber>{1}</StepNumber>
			<StepNumber>{12}</StepNumber>
		</div>
	),
}
