import type { z } from "zod"
import type { ActionContext, ActionHandler, Done } from "@/actions"
import { api, assistantAvailable, type Id, readWriteResult } from "@/backend"
import type { removeSlotInput } from "../inputs"
import type { PlanMeal } from "../rows"
import { removeDishCall } from "../writes"
import { showOnCalendar } from "./calendar-patch"
import { isConflict, MOVED, type ReadMeal, readSlot } from "./read-day"
import { onSlot } from "./slot-queue"

type Input = z.output<typeof removeSlotInput>

const COOKED_MEAL = "Cooked meals can't be removed."
const COOKED_DISH = "Cooked dishes can't be removed."
const UNSAFE_MEAL = "Couldn't remove that meal. Refresh and try again."
const UNSAFE = "Couldn't remove that dish. Refresh and try again."
const NOT_ON_PLAN: Done = {
	ok: false,
	code: "not_found",
	message: "That dish is no longer on the plan.",
}
const CHANGED: Done = { ok: false, code: "version_conflict", message: MOVED }
const UNADDRESSABLE: Done = { ok: false, code: "not_addressable", message: UNSAFE }
/** Beside a dated reserve no removal is both exact and guarded, so none is tried. */
const besideReserve = (): Done => ({
	ok: false,
	code: "not_addressable",
	message: assistantAvailable()
		? "Couldn't remove that meal here. Ask Buna to remove it."
		: UNSAFE_MEAL,
})
/** The meal changed since it was read: read it again and decide again. */
const STALE = "stale" as const
type Attempt = Promise<Done | typeof STALE>

/** One dish of several: rewrite the meal with the others, echoing them by id, at the version read. */
async function removeOneOf(ctx: ActionContext, row: PlanMeal, rows: PlanMeal[]): Attempt {
	const call = removeDishCall(row, rows)
	if (!call) return UNADDRESSABLE
	const raw = await ctx.backend.mutation(
		api.mealSlots.replaceSlot,
		{ ...call, changeRunId: ctx.operationId, requestId: ctx.operationId } as never,
		{
			optimisticUpdate: (store) =>
				showOnCalendar(store, row.slotId, { kind: "remove", dishId: row.dishId }),
		},
	)
	if (isConflict(raw)) return STALE
	if ((raw as { success?: unknown }).success === false)
		return { ok: false, code: "cooked_protected", message: COOKED_DISH }
	const result = readWriteResult(raw)
	if (!result.ok) return result
	return { ok: true, summary: "Removed from plan", runId: result.runId ?? ctx.operationId }
}

/**
 * The meal's only dish: remove the meal, but only as it was read. A clear of its address with the
 * read's revision as a precondition is atomic, so a dish another member adds in between makes it
 * refuse rather than take that dish too (deleteSlot has no such guard). The clear is by address:
 * a dated reserve filed there in the instant between the read and the clear goes with it. That is
 * said, and the run's Undo brings both back; undoing it unasked could overwrite a newer meal.
 */
async function removeOnly(
	ctx: ActionContext,
	guard: NonNullable<ReadMeal["guard"]>,
	slotId: string,
): Attempt {
	const raw = await ctx.backend.mutation(
		api.mealSlots.clearCalendarRange,
		{
			from: guard.date,
			to: guard.date,
			mealTypes: [guard.mealType],
			calendarPreconditions: [
				{ date: guard.date, mealType: guard.mealType, expectedRevision: guard.revision },
			],
			changeRunId: ctx.operationId,
			requestId: ctx.operationId,
		},
		{ optimisticUpdate: (store) => showOnCalendar(store, slotId, { kind: "remove" }) },
	)
	if ((raw.conflicts ?? []).length > 0) return STALE
	const removed = (raw.removedSlots as Array<{ slotId?: unknown }>).map((s) => s.slotId)
	// Unreachable once a cooked meal is refused before the clear (its revision pins it uncooked).
	if (!removed.includes(slotId))
		return Number(raw.cookedSkipped) > 0
			? { ok: false, code: "cooked_protected", message: COOKED_MEAL }
			: UNADDRESSABLE
	const others = removed.some((id) => id !== slotId)
	const summary = others
		? "Removed from plan, along with a saved meal for the same time"
		: "Removed from plan"
	return { ok: true, summary, runId: ctx.operationId }
}

/** The whole meal by id, whatever it holds now (deleteSlot is exact in scope but unguarded). */
async function deleteMeal(ctx: ActionContext, slotId: string): Promise<Done> {
	const raw = await ctx.backend.mutation(
		api.mealSlots.deleteSlot,
		{ slotId: slotId as Id<"mealSlots">, changeRunId: ctx.operationId, requestId: ctx.operationId },
		{ optimisticUpdate: (store, args) => showOnCalendar(store, args.slotId, { kind: "remove" }) },
	)
	if (raw.success === false) return { ok: false, code: "cooked_protected", message: COOKED_MEAL }
	// deleteSlot answers without a receipt; it records the change under our run id.
	return { ok: true, summary: "Removed from plan", runId: ctx.operationId }
}

/**
 * A dish named by id: one of several goes alone, the only one takes its meal as it was read. A meal
 * sharing its day and meal with a dated reserve is refused: by address the reserve would go too,
 * and by id (deleteSlot) a dish added meanwhile would.
 */
async function removeDishById(
	ctx: ActionContext,
	input: Input & { dishId: string },
): Promise<Done> {
	for (let attempt = 0; attempt < 2; attempt++) {
		const { rows, guard, shared } = await readSlot(ctx, input.slotId, input.date)
		// A dish that is already gone must not take the meal's other dish with it.
		const row = rows.find((r) => r.dishId === input.dishId)
		if (!row) return NOT_ON_PLAN
		// Cooked stays (the backend skips it), so the clear is never sent: it could take only a
		// reserve filed beside it meanwhile.
		if ((row.dishCount ?? 1) === 1 && row.status === "cooked")
			return { ok: false, code: "cooked_protected", message: COOKED_MEAL }
		const done =
			(row.dishCount ?? 1) > 1
				? await removeOneOf(ctx, row, rows)
				: guard
					? await removeOnly(ctx, guard, input.slotId)
					: shared
						? besideReserve()
						: UNADDRESSABLE
		if (done !== STALE) return done
	}
	return CHANGED
}

const handler: ActionHandler<Input> = {
	run: (ctx, input) =>
		onSlot(input.slotId, async (): Promise<Done> => {
			const { dishId } = input
			// No dish named: the whole meal goes, whatever it holds.
			return dishId ? removeDishById(ctx, { ...input, dishId }) : deleteMeal(ctx, input.slotId)
		}),
}

export default handler
