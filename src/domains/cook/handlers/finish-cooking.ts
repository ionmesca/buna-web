// finish_cooking (plan 1.7, decision 25). Two branches, one write path each:
//   From a planned meal: Plan's set_slot_status cooks the dish (awaited), then, only when the
//   person gave a thumb or a note, Plan's save_cook_feedback saves it on that dish (the backend
//   refuses feedback before the dish is cooked). Nothing recipe-level: the slot owns the count.
//   From the Library: one cookLogs:createManualLog with the note and the sentiment; never also
//   recipes:markMade, which would count the cook twice (native RecipeDetailStore.recordCook).
// Retries reuse the operation id: the Library log uses it as its idempotency key, Plan's writes get
// ids derived from it, and a cook that already landed under this id is not sent again.
import type { z } from "zod"
import { type ActionContext, type ActionHandler, type Done, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { finishCookingInput } from "../actions/inputs"
import { runPlanAction } from "./nested"

type Input = z.output<typeof finishCookingInput>

/** Operations whose cook already landed; a retry of one sends only the feedback. */
const cookedOperations = new Set<string>()
const remember = (operationId: string) => {
	cookedOperations.add(operationId)
	if (cookedOperations.size > 50)
		cookedOperations.delete(cookedOperations.values().next().value ?? "")
}

async function finishPlannedDish(
	ctx: ActionContext,
	input: Input & { slotId: string },
	feedback: { sentiment: "up" | "down" | "none"; note?: string } | undefined,
): Promise<Done> {
	if (!cookedOperations.has(ctx.operationId)) {
		const cooked = await runPlanAction(
			ctx,
			"set_slot_status",
			{ slotIds: [input.slotId], action: "cook", dishId: input.dishId },
			"cook",
		)
		if (!cooked.ok) return cooked
		remember(ctx.operationId)
	}
	if (!feedback) return { ok: true, summary: "Cooked" }
	const saved = await runPlanAction(
		ctx,
		"save_cook_feedback",
		{ slotId: input.slotId, dishId: input.dishId, ...feedback },
		"feedback",
	)
	return saved.ok ? { ok: true, summary: "Cooked" } : saved
}

async function logLibraryCook(
	ctx: ActionContext,
	recipeId: string,
	feedback: { sentiment: "up" | "down" | "none"; note?: string } | undefined,
): Promise<Done> {
	const raw = await ctx.backend.mutation(api.cookLogs.createManualLog, {
		recipeId: recipeId as Id<"recipes">,
		idempotencyKey: `cook:${ctx.operationId}`,
		...(feedback?.note ? { note: feedback.note } : {}),
		...(feedback && feedback.sentiment !== "none"
			? { metadata: { sentiment: feedback.sentiment } }
			: {}),
	})
	return fromWrite(raw, "Cooked")
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const note = input.note?.trim() || undefined
		const sentiment = input.sentiment ?? "none"
		const feedback = note || sentiment !== "none" ? { sentiment, note } : undefined
		if (input.slotId) return finishPlannedDish(ctx, { ...input, slotId: input.slotId }, feedback)
		if (input.dishId) return { ok: false, code: "invalid_input", message: "A dish needs its meal." }
		return logLibraryCook(ctx, input.recipeId, feedback)
	},
}

export default handler
