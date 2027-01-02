// Undo for what agents did stands in Activity for weeks, unlike the Undo on a toast, so it looks first:
// what someone changed or cooked since is theirs, and an undo that would write over it is refused whole.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import { dishesOf, live } from "../../../src/backend/fake/handlers/plan-writes"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import { toStored } from "./pictures"

/** What a run changed: its rows in the change log. */
export type RunRows = FakeDoc[]

const refusal = (why: string) =>
	fakeDomainError("changed_since", `${why}, so this can't be undone.`)

/** Fields that only say whether a row is there: a run that wrote just these made or removed it. */
const THERE = new Set(["deletedAt", "archivedAt", "removedAt"])

/** Meals and shopping lines are one thing whichever part changed: a cooked meal shouldn't move back,
 *  nor a bought line change its amount. */
const ONE_THING = /^(?:mealSlots|shoppingItems)_/

/** The part of the row that this undo would write over, as it is now; null when the row is gone. */
function stateOf(ctx: FakeContext, row: FakeDoc): string | null {
	const id = String(row.entityId)
	const doc = ctx.db.get(id)
	if (!doc) return null
	const wrote = [
		...Object.keys(row.before as object),
		...((row.absent as string[] | undefined) ?? []),
	].filter((key) => key !== "updatedAt")
	const whole = ONE_THING.test(id) || wrote.every((key) => THERE.has(key))
	const fields = Object.entries(doc)
		.filter(([key]) => (whole ? key !== "updatedAt" : wrote.includes(key)))
		.sort(([a], [b]) => (a < b ? -1 : 1))
	return toStored(Object.fromEntries(fields))
}

/** Notes how a run left what it changed. */
export function noteAfter(ctx: FakeContext, rows: RunRows): void {
	for (const row of rows) ctx.db.patch(row._id, { after: stateOf(ctx, row) })
}

/** Whether everything a run changed is still as it left it. */
export const isUntouched = (ctx: FakeContext, rows: RunRows): boolean =>
	rows.every((row) => row.after === stateOf(ctx, row))

/** Refuses to undo a run when something it changed is different now. */
export function checkUntouched(ctx: FakeContext, rows: RunRows): void {
	if (!isUntouched(ctx, rows)) throw refusal("Someone changed it since")
}

/** Refuses an undo, once made, that left the plan wrong: a meal back where another one is planned now,
 *  or a planned meal without its recipe. */
export function checkPlan(ctx: FakeContext, rows: RunRows): void {
	const touched = [...new Set(rows.map((row) => String(row.entityId)))]
	const meals = touched.filter((id) => id.startsWith("mealSlots_"))
	const gone = touched.filter(
		(id) => id.startsWith("recipes_") && ctx.db.get(id)?.deletedAt !== undefined,
	)
	if (meals.length + gone.length === 0) return
	const slots = live(ctx)
	const uses = (slot: FakeDoc) =>
		[slot, ...dishesOf(slot)].some((dish) => gone.includes(String(dish.recipeId)))
	if (slots.some((slot) => !["cooked", "skipped"].includes(String(slot.status)) && uses(slot)))
		throw refusal("That recipe is on the plan now")
	const taken = (slot: FakeDoc) =>
		slots.some(
			(other) =>
				other._id !== slot._id && other.date === slot.date && other.mealType === slot.mealType,
		)
	if (slots.some((slot) => meals.includes(slot._id) && taken(slot)))
		throw refusal("Something else is planned there now")
}
