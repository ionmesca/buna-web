// The question on the sign-in page (VisitsQuestion.tsx).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { VisitsQuestion } from "./VisitsQuestion"

const meta = {
	title: "Shell/Counting visits",
	component: VisitsQuestion,
	args: { about: "https://heybuna.com/privacy#visits", onAnswer: () => {} },
	parameters: { layout: "fullscreen" },
} satisfies Meta<typeof VisitsQuestion>

export default meta

export const Question: StoryObj<typeof meta> = {}
