// One-shot read of a day's meals, for writes that must echo what the day holds right now.
import type { ActionContext } from "@/actions"
import { api } from "@/backend"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import { addDays, type Day, dayOf } from "../days"
import { type PlanMeal, rowsFromSlot } from "../rows"

export async function readDay(ctx: ActionContext, date: Day): Promise<PlanMeal[]> {
	const raw = await ctx.backend.query(api.mealSlots.listUpcomingCalendar, { from: date, to: date })
	return upcomingCalendarSchema
		.parse(raw)
		.slots.flatMap(rowsFromSlot)
		.filter((row) => row.date === date)
}

/**
 * One meal's rows (one per dish). With its day, a one-day read; without (the Read page knows only
 * the slot id), a read from two weeks back to the end of the horizon, since there is no by-id read.
 */
export async function readSlot(
	ctx: ActionContext,
	slotId: string,
	date: Day | undefined,
): Promise<PlanMeal[]> {
	if (date) return (await readDay(ctx, date)).filter((r) => r.slotId === slotId)
	const today = dayOf(Date.now())
	const raw = await ctx.backend.query(api.mealSlots.listUpcomingCalendar, {
		from: addDays(today, -14),
		to: addDays(today, 182),
	})
	return upcomingCalendarSchema
		.parse(raw)
		.slots.flatMap(rowsFromSlot)
		.filter((r) => r.slotId === slotId)
}

/** The backend's in-band refusal for a stale version or a day that was not empty after all. */
export const isConflict = (raw: unknown) =>
	typeof raw === "object" &&
	raw !== null &&
	(raw as { ok?: unknown }).ok === false &&
	typeof (raw as { currentVersion?: unknown }).currentVersion === "number"

export const MOVED = "Someone else changed that meal just now. Please try again."
