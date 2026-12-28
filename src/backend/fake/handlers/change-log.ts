// Fake change log: writes record what they changed under a run id, and `changeLog:undoRunPublic`
// puts it back, newest first. Same envelopes as the backend: `nothing_to_undo` for an unknown or
// already undone run, and an applied receipt naming the inverse run.
import type { FakeDoc } from "../db"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { sequenced } from "../sequence"

const TABLE = "changeRows"

/** Records that `entityId` held `before` until run `runId` changed it. Fields it didn't have are
 *  named in `absent`: a self-hosted Buna stores rows as JSON, which drops an undefined value. */
export function recordChange(
	ctx: FakeContext,
	runId: string,
	entityId: string,
	before: Record<string, unknown>,
	isUndo = false,
): void {
	const absent = Object.keys(before).filter((key) => before[key] === undefined)
	ctx.db.insert(TABLE, { runId, entityId, before, absent, undone: false, isUndo })
}

/** Who eats here and what they can't. Put back in part, or under what was said since, somebody's allergy
 *  could be lost: only the last of these changes can be undone. */
const isKitchen = (row: FakeDoc) =>
	/^(?:contextDocs|kitchenPeople|kitchenSetups)_/u.test(String(row.entityId))

const conflict = (rows: readonly FakeDoc[], all: readonly FakeDoc[]) =>
	rows.some(isKitchen) &&
	all
		.slice(all.findLastIndex((row) => row._id === rows.at(-1)?._id) + 1)
		.some((row) => isKitchen(row) && !row.undone && !row.isUndo)

let inverseCounter = 0

export const changeLogHandlers: FakeHandlers = {
	"changeLog:undoRunPublic": (ctx: FakeContext, args: { runId: string }) => {
		const rows = ctx.db.all(TABLE).filter((row) => row.runId === args.runId && !row.undone)
		if (rows.length === 0)
			return {
				ok: false,
				error: {
					code: "nothing_to_undo",
					message: "Nothing reversible is recorded under this run id (unknown, or already undone).",
				},
			}
		if (conflict(rows, ctx.db.all(TABLE)))
			return {
				ok: false,
				error: {
					code: "undo_conflict",
					message: "Later changes overwrote this run's edits, so nothing could be safely reverted.",
				},
			}
		inverseCounter += 1
		const inverse = `undo_${sequenced(inverseCounter)}`
		for (const row of rows.reverse()) {
			const entityId = String(row.entityId)
			const absent = (row.absent as string[] | undefined) ?? []
			const before = {
				...(row.before as Record<string, unknown>),
				...Object.fromEntries(absent.map((key) => [key, undefined])),
			}
			// The undo is itself a run: record what it overwrote, so it can be undone too.
			const current: Record<string, unknown> = ctx.db.get(entityId) ?? {}
			recordChange(
				ctx,
				inverse,
				entityId,
				Object.fromEntries(Object.keys(before).map((key) => [key, current[key]])),
				true,
			)
			ctx.db.patch(entityId, before)
			ctx.db.patch(row._id, { undone: true, undoneBy: inverse })
		}
		return {
			undone: rows.length,
			receipt: {
				outcome: "applied",
				operationId: inverse,
				recovery: { class: "reversible", undoHandle: inverse },
			},
		}
	},
}
