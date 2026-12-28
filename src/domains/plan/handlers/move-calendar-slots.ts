import type { z } from "zod"
import { type ActionContext, type ActionHandler, type Done, fromWrite } from "@/actions"
import { api, assistantAvailable } from "@/backend"
import { dayOf } from "@/lib/days"
import type { moveCalendarSlotsInput } from "../inputs"
import { moveChoice, type Place } from "../rules"
import { moveSummary, movesFor } from "../writes"
import { showOnCalendar } from "./calendar-patch"
import { MOVED, readPlace } from "./read-day"
import { onSlot } from "./slot-queue"

type Input = z.output<typeof moveCalendarSlotsInput>

const refuse = (code: string, message: string): Done => ({ ok: false, code, message })
const COOKED = refuse("cooked_protected", "Cooked meals stay where they are.")
const GONE = refuse("not_found", "That meal is no longer on the plan.")
const SAME = refuse("invalid_request", "Pick another day or meal to move it to.")
const unaddressable = () =>
	refuse(
		"not_addressable",
		assistantAvailable()
			? "Couldn't move that meal here. Ask Buna to move it."
			: "Couldn't move that meal. Remove it and add it on the other day.",
	)
/** The meal changed since it was read: read it again and decide again. */
const STALE = "stale" as const

/** A move the backend skipped, in plain words; the first reason that explains it wins. */
function skippedCopy(skipped: unknown[]): Done {
	const reasons = new Set(skipped.map((s) => (s as { reason?: unknown } | null)?.reason))
	if (reasons.has("cooked_source") || reasons.has("cooked_destination")) return COOKED
	if (reasons.has("allergen_conflict") || reasons.has("safety_review_stale"))
		return refuse("allergen_conflict", "Couldn't move that meal because of a safety conflict.")
	if (reasons.has("no_source_slot")) return GONE
	return refuse("not_applied", "Couldn't move that meal. Try again.")
}

/**
 * One try: read both places, decide move or swap, and send it guarded by what was read (the meal's
 * revision there, and the other place's, or that it is empty), so a meal that lands in between is
 * never overwritten: the backend refuses instead and the move reads again.
 */
async function attempt(ctx: ActionContext, from: Place, to: Place): Promise<Done | typeof STALE> {
	const [source, target] = await Promise.all([
		readPlace(ctx, from.date, from.mealType),
		readPlace(ctx, to.date, to.mealType),
	])
	const meal = source.rows[0]
	if (!meal || source.revision === undefined) return GONE
	if (!source.clear || !target.clear) return unaddressable()
	if (source.rows.some((r) => r.status === "cooked")) return COOKED
	const choice = moveChoice(meal.slotId, from, to, target.rows)
	if (choice.kind === "same") return SAME
	if (choice.kind === "cooked") return COOKED
	const other = choice.kind === "swap" ? choice.with : undefined
	const guard = (place: Place, revision: string | undefined) =>
		revision === undefined
			? { ...place, expectAbsent: true }
			: { ...place, expectedRevision: revision }
	const raw = await ctx.backend.mutation(
		api.mealSlots.moveCalendarSlots,
		{
			moves: movesFor(from, to, choice),
			calendarPreconditions: [guard(from, source.revision), guard(to, target.revision)],
			changeRunId: ctx.operationId,
			requestId: ctx.operationId,
		},
		{
			optimisticUpdate: (store) => {
				showOnCalendar(store, meal.slotId, { kind: "move", ...to })
				if (other) showOnCalendar(store, other.slotId, { kind: "move", ...from })
			},
		},
	)
	if ((raw.conflicts ?? []).length > 0) return STALE
	if (raw.moved === 0 || raw.skipped.length > 0) return skippedCopy(raw.skipped)
	const done = fromWrite(raw, moveSummary(from, to, choice.kind, dayOf(Date.now())))
	return done.ok ? { ...done, runId: done.runId ?? ctx.operationId } : done
}

/**
 * Moves one meal to another day or meal type through the backend's one move door, which carries
 * the meal's groceries with it. A meal already there swaps places in the same call; a move never
 * overwrites one. A conflict means someone wrote first: read again and try once more, then say so.
 */
const handler: ActionHandler<Input> = {
	run: (ctx, input) => {
		const [move] = input.moves
		if (!move) return Promise.resolve(GONE)
		const from: Place = { date: move.fromDate, mealType: move.fromMealType }
		const to: Place = { date: move.toDate, mealType: move.toMealType }
		return onSlot(`${from.date}:${from.mealType}`, async (): Promise<Done> => {
			for (let tries = 0; tries < 2; tries++) {
				const done = await attempt(ctx, from, to)
				if (done !== STALE) return done
			}
			return refuse("version_conflict", MOVED)
		})
	},
}

export default handler
