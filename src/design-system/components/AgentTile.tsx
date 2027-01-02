// An agent by its picture: its maker's own logo where Buna knows who it is (lib/agent-sites.ts), else one of
// Buna's own faces, always the same one for the same name. A square with the corners of Buna's own tile, where
// people are round. Decorative: its name stands beside it.
import type { AgentMark } from "@/lib/agent-sites"
import { cn } from "../cn"

/** public/art/agents/face-<name>.webp. The iPhone has the same ones in the same order. */
export const AGENT_FACES = [
	"avocado",
	"lemon",
	"strawberry",
	"egg",
	"aubergine",
	"tomato",
	"pear",
	"mushroom",
] as const

/** Which face an agent goes by: worked out from its name, on every screen and on the iPhone alike. By letters
 *  and numbers alone: Settings says "Kitchen bot (2)" where Activity says "Kitchen bot 2". */
export function faceOf(name: string): (typeof AGENT_FACES)[number] {
	let sum = 0
	for (const letter of name.toLowerCase().match(/[\p{L}\p{M}\p{N}]/gu) ?? [])
		sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) % 1_000_003
	return AGENT_FACES[sum % AGENT_FACES.length] ?? AGENT_FACES[0]
}

export interface AgentTileProps {
	/** Left out where nothing says who it is. */
	mark?: AgentMark
	name: string
	/** Pixels. */
	size?: number
	className?: string
}

export function AgentTile({ mark, name, size = 40, className }: AgentTileProps) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"relative inline-block shrink-0 select-none overflow-hidden rounded-[25%] bg-muted",
				"after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-image-outline",
				className,
			)}
			style={{ width: size, height: size }}
		>
			<img
				src={`/art/agents/${mark ?? `face-${faceOf(name)}`}.webp`}
				alt=""
				draggable={false}
				className="size-full object-cover"
			/>
		</span>
	)
}
