// Fake `mealSlots:moveCalendarSlots`, shaped like the backend: preconditions first (any mismatch
// refuses the whole call), then every source and destination is read before anything is written,
// so a swap (A→B, B→A) and a chain are safe. A cooked source or destination skips its move, and a
// skipped move halts every move into the place it would have emptied. A surviving move re-dates
// its meal; a meal it lands on that is not itself moving is overwritten. Every change is recorded
// under the run id so undo_run reverses it. The groceries are the backend's to carry; the fake
// keeps no shopping rows per meal.
import type { FakeDoc } from "../db"
import type { FakeContext } from "../live-queries"
import { receipt } from "./plan-answers"
import { type Precondition, preconditionConflicts } from "./plan-clear"
import { change, live, runIdFor } from "./plan-writes"

interface Move {
	fromDate: string
	fromMealType: string
	toDate: string
	toMealType: string
}
type Plan = { move: Move; source: FakeDoc; destination?: FakeDoc }

const at = (ctx: FakeContext, date: string, mealType: string) =>
	live(ctx).find((s) => s.date === date && s.mealType === mealType)
const fromKey = (m: Move) => `${m.fromDate}:${m.fromMealType}`
const toKey = (m: Move) => `${m.toDate}:${m.toMealType}`

function read(ctx: FakeContext, moves: Move[]) {
	const skipped: Array<Move & { reason: string }> = []
	let plans: Plan[] = []
	for (const move of moves) {
		const source = at(ctx, move.fromDate, move.fromMealType)
		const destination = at(ctx, move.toDate, move.toMealType)
		if (!source) skipped.push({ ...move, reason: "no_source_slot" })
		else if (source.status === "cooked") skipped.push({ ...move, reason: "cooked_source" })
		else if (destination?.status === "cooked")
			skipped.push({ ...move, reason: "cooked_destination" })
		else plans.push({ move, source, destination })
	}
	// A move into a place whose own move was skipped would destroy that meal: it halts too.
	const listed = new Set(moves.map(fromKey))
	for (let halted = true; halted; ) {
		const leaving = new Set(plans.map((p) => fromKey(p.move)))
		const blocked = plans.find(
			(p) => p.destination && listed.has(toKey(p.move)) && !leaving.has(toKey(p.move)),
		)
		halted = blocked !== undefined
		if (blocked) {
			skipped.push({ ...blocked.move, reason: "chained_move_skipped" })
			plans = plans.filter((p) => p !== blocked)
		}
	}
	return { plans, skipped }
}

export function moveCalendarSlots(
	ctx: FakeContext,
	args: { moves: Move[]; calendarPreconditions?: Precondition[]; changeRunId?: string },
) {
	const conflicts = preconditionConflicts(ctx, args.calendarPreconditions)
	if (conflicts.length > 0)
		return {
			success: false,
			moved: 0,
			movedSlots: [],
			skipped: [],
			conflicts,
			receipt: { ...receipt("refused"), outcome: "refused" },
		}
	const runId = runIdFor(args.changeRunId)
	const { plans, skipped } = read(ctx, args.moves)
	const moving = new Set(plans.map((p) => p.source._id))
	for (const { destination } of plans)
		if (destination && !moving.has(destination._id))
			change(ctx, runId, destination, { deletedAt: ctx.now() })
	for (const { move, source } of plans)
		change(ctx, runId, source, { date: move.toDate, mealType: move.toMealType })
	return {
		success: skipped.length === 0,
		moved: plans.length,
		movedSlots: plans.map(({ move, source }) => ({
			...move,
			recipeId: source.recipeId,
			title: source.title,
			status: source.status,
		})),
		skipped,
		receipt: { ...receipt(runId), outcome: skipped.length > 0 ? "partial" : "applied" },
	}
}
