// finish_cooking (plan 1.7, decision 25). Two branches, one write path each:
//   From a planned meal: Plan's set_slot_status cooks the dish (awaited), then, only when the
//   person gave a thumb or a note, Plan's save_cook_feedback saves it on that dish (the backend
//   refuses feedback before the dish is cooked). Nothing recipe-level: the slot owns the count.
//   From the Library: one cookLogs:createManualLog with the note and the sentiment; never also
//   recipes:markMade, which would count the cook twice (native RecipeDetailStore.recordCook).
// Retries reuse the operation id: the Library log uses it as its idempotency key, Plan's writes get
// ids derived from it, and a cook that already landed under this id is not sent again.
// A planned dish is read again before it is cooked: another member may have swapped it for another
// recipe while Cook was open, and the write carries the meal's version, so a swap after the read is
// refused too. Either way nothing is written and the person is told why.
import type { z } from "zod"
import { type ActionContext, type ActionHandler, type Done, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import { upcomingCalendarSchema } from "@/backend/schemas/cook"
import type { finishCookingInput } from "../actions/inputs"
import { addDays, localDay, plannedDish } from "../rules"
import { runPlanAction } from "./nested"

type Input = z.output<typeof finishCookingInput>

/** Operations whose cook already landed; a retry of one sends only the feedback. */
const cookedOperations = new Set<string>()
const remember = (operationId: string) => {
	cookedOperations.add(operationId)
	if (cookedOperations.size > 50)
		cookedOperations.delete(cookedOperations.values().next().value ?? "")
}

const CHANGED: Done = {
	ok: false,
	code: "dish_changed",
	message: "Someone changed this dish, so it wasn't marked as cooked.",
}
const GONE: Done = {
	ok: false,
	code: "not_found",
	message: "That dish is no longer on the plan, so it wasn't marked as cooked.",
}

/** How far back a cook can start from: Plan's History shows 45 days, each with Start cooking. */
const HISTORY_DAYS = 45
/** How far ahead Plan's horizon reaches. */
const HORIZON_DAYS = 182

/**
 * The meal as it stands now. There is no by-id read: Plan's History to the end of the horizon, and
 * one day more than Cook has open. For the very same days the client gives what it holds, so a read
 * that failed once would fail every press after it.
 */
async function readMeal(ctx: ActionContext, slotId: string) {
	const today = localDay(Date.now())
	const raw = await ctx.backend.query(api.mealSlots.listUpcomingCalendar, {
		from: addDays(today, -HISTORY_DAYS - 1),
		to: addDays(today, HORIZON_DAYS),
	})
	return upcomingCalendarSchema.parse(raw).slots.find((slot) => slot._id === slotId)
}

/**
 * Cooks the dish only while the meal still holds this recipe there, at the version just read. An
 * unrelated change to the meal in between is read once more; a swap is refused.
 */
async function cookPlannedDish(ctx: ActionContext, input: Input & { slotId: string }) {
	let result: Done = CHANGED
	for (let attempt = 0; attempt < 2; attempt++) {
		const dish = plannedDish(await readMeal(ctx, input.slotId), input.recipeId, input.dishId)
		if (dish.kind === "gone") return GONE
		if (dish.kind === "changed") return CHANGED
		result = await runPlanAction(
			ctx,
			"set_slot_status",
			{
				slotIds: [input.slotId],
				action: "cook",
				dishId: dish.dishId ?? input.dishId,
				...(dish.version !== undefined ? { expectedVersion: dish.version } : {}),
			},
			"cook",
		)
		if (result.ok || result.code !== "version_conflict") return result
	}
	return result
}

async function finishPlannedDish(
	ctx: ActionContext,
	input: Input & { slotId: string },
	feedback: { sentiment: "up" | "down" | "none"; note?: string } | undefined,
): Promise<Done> {
	if (!cookedOperations.has(ctx.operationId)) {
		const cooked = await cookPlannedDish(ctx, input)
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
