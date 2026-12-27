// Undo for what agents did stands in Activity for weeks, unlike the Undo on a toast, so it looks first:
// what someone changed or cooked since is theirs, and an undo that would write over it is refused whole.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import { live } from "../../../src/backend/fake/handlers/plan-writes"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { toStored } from "./pictures"

/** What a run changed: its rows in the change log. */
export type RunRows = FakeDoc[]

/** Fields that only say whether a row is there: a run that wrote just these made or removed it. */
const THERE = new Set(["deletedAt", "archivedAt", "removedAt"])

/** The part of the row that this undo would write over, as it is now; null when the row is gone. */
function stateOf(ctx: FakeContext, row: FakeDoc): string | null {
	const doc = ctx.db.get(String(row.entityId))
	if (!doc) return null
	const wrote = [
		...Object.keys(row.before as object),
		...((row.absent as string[] | undefined) ?? []),
	].filter((key) => key !== "updatedAt")
	// A meal is one thing whichever part of it changed: moving a cooked one back would be wrong too.
	const whole =
		String(row.entityId).startsWith("mealSlots_") || wrote.every((key) => THERE.has(key))
	const fields = Object.entries(doc)
		.filter(([key]) => (whole ? key !== "updatedAt" : wrote.includes(key)))
		.sort(([a], [b]) => (a < b ? -1 : 1))
	return toStored(Object.fromEntries(fields))
}

/** Notes how a run left what it changed. */
export function noteAfter(ctx: FakeContext, rows: RunRows): void {
	for (const row of rows) ctx.db.patch(row._id, { after: stateOf(ctx, row) })
}

/** Refuses to undo a run when something it changed is different now. */
export function checkUntouched(ctx: FakeContext, rows: RunRows): void {
	if (rows.some((row) => row.after !== stateOf(ctx, row)))
		throw fakeDomainError("changed_since", "This changed since, so it can't be undone.")
}

/** Refuses an undo that would bring a meal back to where another one is planned now. */
export function checkOneMealEach(ctx: FakeContext, rows: RunRows): void {
	const touched = new Set(rows.map((row) => row.entityId))
	if (![...touched].some((id) => String(id).startsWith("mealSlots_"))) return
	const slots = live(ctx)
	for (const slot of slots) {
		if (!touched.has(slot._id)) continue
		const twin = slots.find(
			(other) =>
				other._id !== slot._id && other.date === slot.date && other.mealType === slot.mealType,
		)
		if (twin)
			throw fakeDomainError(
				"changed_since",
				"Something else is planned there now, so this can't be undone.",
			)
	}
}
