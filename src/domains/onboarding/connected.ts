// Whether the agent they picked is connected, told from the household's list of connections. Connected is
// all Buna can count on: whether an agent then sets the kitchen up as well depends on the tools it has
// there, so the page that waits for it goes on without that.
import { agentOf, type ConnectedToken } from "@/backend/schemas/settings"
import type { PlanningAgent } from "./agents"

/** What to call the agent that is in, or null while none is. A site Buna knows proves whose agent it is. One
 *  without a known site counts for an agent Buna knows no site of. Any other counts only when it came while
 *  this was asked: they may have connected another one than they picked. */
export function connectedAs(
	{ name, mark }: PlanningAgent,
	tokens: readonly ConnectedToken[],
	/** The connections there were when this was first asked, by id. */
	before: readonly string[],
): string | null {
	if (tokens.some((token) => agentOf(token)?.mark === mark)) return name
	const came = tokens.find((token) => !before.includes(token.id))
	return came ? (agentOf(came)?.name ?? name) : null
}
