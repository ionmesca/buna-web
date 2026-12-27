// What a person's own agent changed, in Activity: one line per change with the key's name, which Undo
// takes back whole for as long as its change records are kept (lib/world.ts).
import type { FakeDoc } from "../../../src/backend/fake/db"
import { changeLogHandlers } from "../../../src/backend/fake/handlers/change-log"
import { libraryActivityHandlers } from "../../../src/backend/fake/handlers/library-activity"
import type { FakeContext, FakeHandlers } from "../../../src/backend/fake/live-queries"

/** Just under how long change records are kept: a line never offers an Undo that is gone. */
const UNDO_MS = 29 * 86_400_000

export interface AgentChange {
	action: "create" | "update" | "delete"
	entityType: "meal" | "recipe" | "shoppingItem" | "pantryItem"
	entityId: string
	/** "Planned Dal for Tue, Jan 5": what a person reads. */
	summary: string
}

interface Details {
	runId: string
	agent: true
	/** The run that undid it. */
	undoneBy?: string
}

const detailsOf = (row: FakeDoc | null | undefined) => row?.details as Details | undefined

export const agentLines = (ctx: FakeContext): FakeDoc[] =>
	ctx.db.all("auditLog").filter((row) => detailsOf(row)?.agent)

export const runOf = (row: FakeDoc) => detailsOf(row)?.runId
export const isUndone = (row: FakeDoc) => detailsOf(row)?.undoneBy !== undefined
export const canUndo = (row: FakeDoc, now: number) =>
	!isUndone(row) && now - Number(row.createdAt) < UNDO_MS

export function logAgentChange(
	ctx: FakeContext,
	by: { label: string; userId: string },
	runId: string,
	change: AgentChange,
): void {
	ctx.db.insert("auditLog", {
		...change,
		actor: by.label,
		userId: by.userId,
		householdId: ctx.db.all("households")[0]?._id,
		details: { runId, agent: true } satisfies Details,
		createdAt: ctx.now(),
	})
}

/** The demo's feed, with whether an agent's line can be undone or was. */
function activity(ctx: FakeContext, args: never) {
	const feed = libraryActivityHandlers["activityFeed:getHouseholdActivity"](ctx, args) as {
		items: Array<{ id: string }>
	}
	const lines = new Map(agentLines(ctx).map((row) => [row._id, row]))
	const items = feed.items.map((item) => {
		const line = lines.get(item.id)
		if (!line) return item
		return { ...item, undo: isUndone(line) ? "done" : canUndo(line, ctx.now()) ? "can" : "gone" }
	})
	return { ...feed, items }
}

/** The demo's Undo, which also marks the agent's line it undoes, and clears it when undone in turn. */
function undoRun(ctx: FakeContext, args: { runId: string }) {
	const result = changeLogHandlers["changeLog:undoRunPublic"](ctx, args as never) as {
		receipt?: { operationId: string }
	}
	const undoneBy = result.receipt?.operationId
	if (!undoneBy) return result
	for (const row of agentLines(ctx)) {
		const details = detailsOf(row)
		if (details?.runId === args.runId) ctx.db.patch(row._id, { details: { ...details, undoneBy } })
		else if (details?.undoneBy === args.runId)
			ctx.db.patch(row._id, { details: { runId: details.runId, agent: true } })
	}
	return result
}

export const agentActivityHandlers: FakeHandlers = {
	"activityFeed:getHouseholdActivity": activity,
	"changeLog:undoRunPublic": undoRun,
}
