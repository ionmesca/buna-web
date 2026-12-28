import type { Meta, StoryObj } from "@storybook/react-vite"
import { type AgentMark, AgentTile } from "./AgentLogo"

const meta = { title: "Components/AgentLogo", component: AgentTile } satisfies Meta<
	typeof AgentTile
>
export default meta

const MARKS: AgentMark[] = ["claude", "chatgpt", "grok", "claudeCode", "codex", "cursor"]

/** The agents Buna has steps for, and one it only knows by the name it gave itself. */
export const Agents: StoryObj = {
	render: () => (
		<div className="flex flex-col gap-lg">
			{(["row", "large"] as const).map((size) => (
				<div key={size} className="flex flex-wrap gap-md">
					{MARKS.map((mark) => (
						<AgentTile key={mark} mark={mark} name={mark} size={size} />
					))}
					<AgentTile name="Kitchen display" size={size} />
				</div>
			))}
		</div>
	),
}
