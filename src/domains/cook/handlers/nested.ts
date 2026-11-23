// Runs one of Plan's actions by name inside finish_cooking (plan 1.7: Cook calls Plan's
// set_slot_status and save_cook_feedback rather than writing slots itself). It keeps the runner's
// rules that matter inside a run: the action's own strict input, its availability, its lazily
// loaded handler, and this run's abort signal and tracked backend port, so "never sent" and
// "answer lost" stay honest. The outer action owns the acknowledgement, so nothing here shows a
// toast. The nested write gets an id derived from the outer operation id ("{op}:{part}"), so a
// retry of the outer run repeats the same ids. A ctx.run seam in src/actions would replace this
// (docs/decisions/2026-10-04-s7-nested-plan-actions.md).
import { safeParse } from "zod/mini"
import type { ActionContext, ActionDef, Done } from "@/actions"
import { planActions } from "@/domains/plan"

type PlanActionName = (typeof planActions)[number]["name"]

export async function runPlanAction(
	ctx: ActionContext,
	name: PlanActionName,
	input: Record<string, unknown>,
	part: string,
): Promise<Done> {
	const def = (planActions as ReadonlyArray<ActionDef>).find((d) => d.name === name)
	if (!def) return { ok: false, code: "unknown_action", message: `No action is named ${name}.` }
	const parsed = safeParse(def.input, input)
	if (!parsed.success)
		return { ok: false, code: "invalid_input", message: `Invalid input for ${name}.` }
	if (def.available && !def.available({ screen: ctx.screen }))
		return { ok: false, code: "unavailable", message: "That isn't available here." }
	const handler = (await def.load()).default
	return handler.run({ ...ctx, operationId: `${ctx.operationId}:${part}` }, parsed.data)
}
