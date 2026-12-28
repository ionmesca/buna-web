// Fake `mealSlots:clearCalendarRange`, shaped like the backend: every precondition is checked
// against the meal at its address first (its revision, or that it is absent) and any mismatch
// refuses the whole clear; otherwise every meal in the range is removed except cooked ones, each
// change recorded under the run id so undo_run restores it.
import { calendarSlotRevision } from "../../schemas/calendar-revision"
import type { FakeContext } from "../live-queries"
import { receipt } from "./plan-answers"
import { change, live, runIdFor } from "./plan-writes"

export interface Precondition {
	date: string
	mealType: string
	expectedRevision?: string
	expectAbsent?: boolean
}

/** Every precondition the meal at its address no longer meets (its revision, or being absent). */
export function preconditionConflicts(ctx: FakeContext, preconditions: Precondition[] = []) {
	return preconditions.flatMap((p) => {
		const current = live(ctx).find((s) => s.date === p.date && s.mealType === p.mealType)
		const changed = p.expectAbsent
			? Boolean(current)
			: !current || calendarSlotRevision(current) !== p.expectedRevision
		return changed ? [{ date: p.date, mealType: p.mealType, currentAbsent: !current }] : []
	})
}

export function clearCalendarRange(
	ctx: FakeContext,
	args: {
		from: string
		to: string
		mealTypes?: string[]
		calendarPreconditions?: Precondition[]
		changeRunId?: string
	},
) {
	const slots = live(ctx).filter(
		(s) =>
			String(s.date) >= args.from &&
			String(s.date) <= args.to &&
			(!args.mealTypes || args.mealTypes.includes(String(s.mealType))),
	)
	const conflicts = preconditionConflicts(ctx, args.calendarPreconditions)
	const none = { removedSlots: [], sameRunSkipped: 0, sameRunSkippedSlots: [] }
	if (conflicts.length > 0)
		return {
			...none,
			success: false,
			removed: 0,
			cookedSkipped: 0,
			conflicts,
			receipt: { ...receipt("refused"), outcome: "refused" },
		}
	const runId = runIdFor(args.changeRunId)
	const removable = slots.filter((s) => s.status !== "cooked")
	for (const slot of removable) change(ctx, runId, slot, { deletedAt: ctx.now() })
	return {
		...none,
		success: true,
		removed: removable.length,
		removedSlots: removable.map((s) => ({ slotId: s._id, date: s.date, mealType: s.mealType })),
		cookedSkipped: slots.length - removable.length,
		receipt: receipt(runId),
	}
}
