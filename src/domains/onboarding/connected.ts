// Whether the agent they picked is connected, told from the household's list of connections. Connected is
// all Buna can count on: whether an agent then sets the kitchen up as well depends on the tools it has
// there, so the page that waits for it goes on without that.
import { agentOf, type ConnectedToken } from "@/backend/schemas/settings"
import { type AgentMark, logoOf, plainName } from "@/lib/agent-sites"
import type { PlanningAgent } from "./agents"

/** The agent that is in: what to call it, and whose logo it has, if any. */
export interface ComeIn {
	name: string
	mark?: AgentMark
}

/** The agent that is in, or null while none is. A site Buna knows proves whose agent it is. One
 *  without a known site counts for an agent Buna knows no site of. Any other counts only when it came while
 *  this was asked: they may have connected another one than they picked. At a site that isn't the picked one's
 *  it goes by its own name. */
export function connectedAs(
	{ key, name, mark }: PlanningAgent,
	tokens: readonly ConnectedToken[],
	/** The connections there were when they picked it, by id. */
	before: readonly string[],
): ComeIn | null {
	const picked = { name, mark: key === "buna" ? undefined : key }
	if (tokens.some((token) => agentOf(token)?.mark === mark)) return picked
	const came = tokens.find((token) => !before.includes(token.id))
	if (!came) return null
	const isOther = mark !== undefined && came.provenHost !== null
	return (
		agentOf(came) ??
		(isOther ? { name: came.label, mark: logoOf({ ...came, name: came.label }) } : picked)
	)
}

/** Whose logo an agent goes by of which only the name is known, as it gave it itself: the one that every
 *  connection of that name has. */
export function logoByName(name: string, tokens: readonly ConnectedToken[]): AgentMark | undefined {
	const [mark, ...others] = new Set(
		tokens
			.filter(({ label }) => plainName(label) === plainName(name))
			.map(({ label, ...token }) => logoOf({ ...token, name: label })),
	)
	return others.length > 0 ? undefined : mark
}
