// One-shot read of a day's meals, for writes that must echo what the day holds right now.
import type { ActionContext } from "@/actions"
import { api } from "@/backend"
import { calendarSlotRevision } from "@/backend/schemas/calendar-revision"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import { addDays, type Day, dayOf } from "../days"
import { type MealType, type PlanMeal, rowsFromSlot } from "../rows"

export async function readDay(ctx: ActionContext, date: Day): Promise<PlanMeal[]> {
	const raw = await ctx.backend.query(api.mealSlots.listUpcomingCalendar, { from: date, to: date })
	return upcomingCalendarSchema
		.parse(raw)
		.slots.flatMap(rowsFromSlot)
		.filter((row) => row.date === date)
}

/**
 * A meal as the backend holds it now: its rows and, when it alone holds its day and meal, its
 * address and revision, so a guarded clear of the address clears only it. `shared` says a dated
 * reserve sits at the same address, where no clear is the meal's alone.
 */
export interface ReadMeal {
	rows: PlanMeal[]
	guard?: { date: Day; mealType: MealType; revision: string }
	shared?: boolean
}

/**
 * One meal's rows (one per dish). With its day, a one-day read; without (the Read page knows only
 * the slot id), a read from two weeks back to the end of the horizon, since there is no by-id read.
 */
export async function readSlot(
	ctx: ActionContext,
	slotId: string,
	date: Day | undefined,
): Promise<ReadMeal> {
	const today = dayOf(Date.now())
	const range = date
		? { from: date, to: date }
		: { from: addDays(today, -14), to: addDays(today, 182) }
	const raw = await ctx.backend.query(api.mealSlots.listUpcomingCalendar, range)
	const rows = upcomingCalendarSchema
		.parse(raw)
		.slots.flatMap(rowsFromSlot)
		.filter((r) => r.slotId === slotId)
	// The revision is the backend's, over the slot's stored fields, so it comes from the raw read,
	// which also holds the bench's dated reserves the rows leave out.
	const all = (raw as { slots?: Array<Record<string, unknown>> }).slots ?? []
	const slot = all.find((s) => s._id === slotId)
	const row = rows[0]
	if (!slot || !row) return { rows }
	const shared = all.some(
		(s) => s._id !== slotId && s.date === slot.date && s.mealType === slot.mealType,
	)
	if (shared) return { rows, shared }
	return {
		rows,
		guard: { date: row.date, mealType: row.mealType, revision: calendarSlotRevision(slot) },
	}
}

/**
 * What one day and meal hold now: the rows shown there, and the revision of the one meal there, so
 * a move can claim it exactly as read. `clear` is false when the place holds something the rows do
 * not show (a dated reserve, or a meal that cannot be read), which a move would carry or overwrite.
 */
export interface ReadPlace {
	rows: PlanMeal[]
	revision?: string
	clear: boolean
}

export async function readPlace(
	ctx: ActionContext,
	date: Day,
	mealType: MealType,
): Promise<ReadPlace> {
	const raw = await ctx.backend.query(api.mealSlots.listUpcomingCalendar, { from: date, to: date })
	const slots = ((raw as { slots?: Array<Record<string, unknown>> }).slots ?? []).filter(
		(s) => s.date === date && s.mealType === mealType,
	)
	const rows = upcomingCalendarSchema
		.parse(raw)
		.slots.flatMap(rowsFromSlot)
		.filter((r) => r.date === date && r.mealType === mealType)
	const slot = slots[0]
	if (!slot) return { rows, clear: rows.length === 0 }
	const clear = slots.length === 1 && rows.length > 0 && rows.every((r) => r.slotId === slot._id)
	return { rows, revision: calendarSlotRevision(slot), clear }
}

/** The backend's in-band refusal for a stale version or a day that was not empty after all. */
export const isConflict = (raw: unknown) =>
	typeof raw === "object" &&
	raw !== null &&
	(raw as { ok?: unknown }).ok === false &&
	typeof (raw as { currentVersion?: unknown }).currentVersion === "number"

export const MOVED = "Someone else changed that meal just now. Please try again."
