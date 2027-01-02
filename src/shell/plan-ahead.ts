// Plan ahead with the person's own agent, which is all there is on an install without Buna's assistant (a
// self-hosted Buna), and what the Plan asks for once one has connected: the door opens a sheet with what to ask it, or with the way to connect one. The agent
// is read first, so the sheet opens with its words in it; a slow connection opens it on a placeholder.
import type { ActionHandler, Done } from "@/actions"
import { loadOwnAgent } from "@/domains/settings"
import { shellUi } from "./ui-store"

/** Counts the presses, so a late answer fills or closes only the sheet its own press opened. */
let presses = 0

/** Longer than this without a sign of life and the press looks lost. */
const GRACE_MS = 250

export const openPlanAhead: ActionHandler<{ loved?: string[] | undefined }>["run"] = async (
	ctx,
	{ loved },
): Promise<Done> => {
	const instant = ctx.source !== "pointer" && ctx.source !== "plus"
	presses += 1
	const press = presses
	let waiting = false
	const grace = setTimeout(() => {
		if (press !== presses) return
		waiting = true
		shellUi.openPlanAhead(undefined, instant)
	}, GRACE_MS)
	try {
		const { readOwnAgent } = await loadOwnAgent()
		const agent = await readOwnAgent(ctx.backend, loved)
		// Closed in the meantime, it stays closed.
		if (press !== presses) return { ok: true, summary: "Opened again" }
		if (waiting) shellUi.fillPlanAhead(agent)
		else shellUi.openPlanAhead(agent, instant)
		return { ok: true, summary: agent ? "What to ask your own agent" : "Connect your own agent" }
	} catch (error) {
		if (waiting && press === presses) shellUi.close("planAhead")
		throw error
	} finally {
		clearTimeout(grace)
	}
}
