// An agent's own mark on its own ground, only to say which one it is: decorative, its name stands
// beside it. Buna's is the b on its tile.
import { AGENT_COLOURS, AGENT_MARKS } from "@/design-system/art/agent-marks.art"
import { cn } from "@/design-system/cn"
import { BunaTile } from "@/design-system/components/BunaMark"
import type { AgentKey } from "../agents"
import dot from "./assets/agent-dot.webp"
import duet from "./assets/agent-duet.webp"
import grok from "./assets/agent-grok.webp"
import muse from "./assets/agent-muse.webp"

const PICTURES: Partial<Record<AgentKey, string>> = { dot, duet, grok, muse }

const isDrawn = (agent: string): agent is keyof typeof AGENT_MARKS =>
	Object.hasOwn(AGENT_MARKS, agent)

export interface AgentLogoProps {
	/** One of ours, or the key a kitchen's agent gave itself. */
	agent: string
	name?: string
	/** Pixels. */
	size?: number
	className?: string
}

export function AgentLogo({ agent, name = agent, size = 44, className }: AgentLogoProps) {
	const shape = cn("shrink-0 overflow-hidden", className)
	const style = { width: size, height: size, borderRadius: size * 0.27 }
	if (agent === "buna") return <BunaTile side={size} className={className} />
	const picture = PICTURES[agent as AgentKey]
	if (picture) return <img src={picture} alt="" className={shape} style={style} />
	if (isDrawn(agent)) {
		const [viewBox, path] = AGENT_MARKS[agent]
		const { ground, ink } = AGENT_COLOURS[agent]
		return (
			<span
				aria-hidden="true"
				className={cn(shape, "inline-grid place-items-center")}
				style={{ ...style, background: ground }}
			>
				<svg
					viewBox={viewBox}
					fill={ink}
					aria-hidden="true"
					className={agent === "chatgpt" ? "size-[72%]" : "size-[58%]"}
				>
					<path fillRule="evenodd" d={path} />
				</svg>
			</span>
		)
	}
	return (
		<span
			aria-hidden="true"
			className={cn(shape, "inline-grid place-items-center bg-muted font-semibold")}
			style={{ ...style, fontSize: size * 0.42 }}
		>
			{name.charAt(0).toUpperCase()}
		</span>
	)
}
