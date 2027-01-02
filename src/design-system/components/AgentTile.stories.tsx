import type { Meta, StoryObj } from "@storybook/react-vite"
import { AGENT_MARKS } from "@/lib/agent-sites"
import { AgentTile } from "./AgentTile"

const meta = { title: "Components/AgentTile", component: AgentTile } satisfies Meta<
	typeof AgentTile
>
export default meta

/** Every agent Buna knows by its logo, in a row and over its steps. */
export const Logos: StoryObj = {
	render: () => (
		<div className="flex flex-col gap-lg">
			{[40, 72].map((size) => (
				<div key={size} className="flex flex-wrap gap-md">
					{AGENT_MARKS.map((mark) => (
						<AgentTile key={mark} mark={mark} name={mark} size={size} />
					))}
				</div>
			))}
		</div>
	),
}

/** Agents without a logo, one for each face. */
export const Faces: StoryObj = {
	render: () => (
		<div className="flex flex-wrap gap-md">
			{[
				"Home assistant",
				"Kitchen display",
				"Home dashboard",
				"Dinner bot",
				"Kitchen bot 2",
				"An agent",
				"Meal helper",
				"My agent",
			].map((name) => (
				<AgentTile key={name} name={name} />
			))}
		</div>
	),
}
