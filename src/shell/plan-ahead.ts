// Plan ahead on an install without Buna's assistant (a self-hosted Buna): the planning is the person's
// own agent's, so the door opens a sheet with what to ask it, or with the way to connect one. The agent
// is read first, so the sheet opens with its words in it.
import type { ActionHandler, Done } from "@/actions"
import { loadOwnAgent } from "@/domains/settings"
import { shellUi } from "./ui-store"

export const openPlanAhead: ActionHandler<Record<string, never>>["run"] = async (
	ctx,
): Promise<Done> => {
	const { readOwnAgent } = await loadOwnAgent()
	const agent = await readOwnAgent(ctx.backend)
	shellUi.openPlanAhead(agent, ctx.source !== "pointer" && ctx.source !== "plus")
	return { ok: true, summary: agent ? "What to ask your own agent" : "Connect your own agent" }
}
