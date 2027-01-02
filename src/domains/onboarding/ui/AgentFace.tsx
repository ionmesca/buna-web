// The agent a page is about, by its picture. Buna's is the b on its tile.
import { AgentTile } from "@/design-system/components/AgentTile"
import { BunaTile } from "@/design-system/components/BunaMark"
import { AGENT_MARKS } from "@/lib/agent-sites"

export interface AgentFaceProps {
	/** One of ours, or the key a kitchen's agent gave itself. */
	agent: string
	name?: string
	/** Pixels. */
	size?: number
}

export function AgentFace({ agent, name = agent, size = 44 }: AgentFaceProps) {
	if (agent === "buna") return <BunaTile side={size} />
	return <AgentTile mark={AGENT_MARKS.find((mark) => mark === agent)} name={name} size={size} />
}
