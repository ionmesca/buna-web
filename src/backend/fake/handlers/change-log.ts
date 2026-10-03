// Fake change log: writes record what they changed under a run id, and `changeLog:undoRunPublic`
// puts it back, newest first. Same envelopes as the backend: `nothing_to_undo` for an unknown or
// already undone run, and an applied receipt naming the inverse run.
import type { FakeContext, FakeHandlers } from "../live-queries"

const TABLE = "changeRows"

/** Records that `entityId` held `before` until run `runId` changed it. */
export function recordChange(
	ctx: FakeContext,
	runId: string,
	entityId: string,
	before: Record<string, unknown>,
): void {
	ctx.db.insert(TABLE, { runId, entityId, before, undone: false })
}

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
		for (const row of rows.reverse()) {
			ctx.db.patch(String(row.entityId), row.before as Record<string, unknown>)
			ctx.db.patch(row._id, { undone: true })
		}
		inverseCounter += 1
		const inverse = `undo_${inverseCounter}`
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
