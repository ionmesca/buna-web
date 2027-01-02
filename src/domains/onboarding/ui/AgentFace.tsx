// One of the agents they can pick, by its picture. Buna's is the b on its tile.
import { AgentTile } from "@/design-system/components/AgentTile"
import { BunaTile } from "@/design-system/components/BunaMark"
import type { AgentKey } from "../agents"

export interface AgentFaceProps {
	agent: AgentKey
	name?: string
	/** Pixels. */
	size?: number
}

export function AgentFace({ agent, name = agent, size = 44 }: AgentFaceProps) {
	if (agent === "buna") return <BunaTile side={size} />
	return <AgentTile mark={agent} name={name} size={size} />
}
