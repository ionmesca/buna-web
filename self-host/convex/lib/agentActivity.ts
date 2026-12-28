// What a person's own agent changed, in Activity: one line per change with the key's name, which Undo
// takes back whole for as long as its change records are kept (lib/world.ts).
import type { FakeDoc } from "../../../src/backend/fake/db"
import { changeLogHandlers } from "../../../src/backend/fake/handlers/change-log"
import { libraryActivityHandlers } from "../../../src/backend/fake/handlers/library-activity"
import type { FakeContext, FakeHandlers } from "../../../src/backend/fake/live-queries"
import { checkPlan, checkUntouched, isUntouched, noteAfter, type RunRows } from "./agentUndo"

/** Just under how long change records are kept: a line never offers an Undo that is gone. */
const UNDO_MS = 29 * 86_400_000

export interface AgentChange {
	action: "create" | "update" | "delete"
	entityType: "meal" | "recipe" | "shoppingItem" | "pantryItem" | "household"
	entityId: string
	/** "Planned Dal for Tue, Jan 5": what a person reads. */
	summary: string
	/** It can't be taken back by Undo: cooking, which the counts remember. */
	keeps?: true
}

/** The key a change was made with, by its name and its person. */
export interface KeyOwner {
	label: string
	userId: string
}

interface Details {
	runId: string
	agent: true
	/** The run that Undo takes back now: the agent's own, or after an Undo and its Undo, a later one.
	 *  None for what can't be taken back (cooking). */
	live?: string
	undone?: boolean
}

const detailsOf = (row: FakeDoc | null | undefined) => row?.details as Details | undefined

export const agentLines = (ctx: FakeContext): FakeDoc[] =>
	ctx.db.all("auditLog").filter((row) => detailsOf(row)?.agent)

export const runOf = (row: FakeDoc) => detailsOf(row)?.runId
export const liveRunOf = (row: FakeDoc) => detailsOf(row)?.live
export const isUndone = (row: FakeDoc) => detailsOf(row)?.undone === true
export const canUndo = (row: FakeDoc, now: number) =>
	!isUndone(row) && liveRunOf(row) !== undefined && now - Number(row.createdAt) < UNDO_MS

const rowsOfRun = (ctx: FakeContext, runId: string) =>
	ctx.db.all("changeRows").filter((row) => row.runId === runId && !row.undone)

/** How long a run may go on. Its line keeps its day, and Undo runs out a month after that. */
const GOES_ON_MS = 3 * 86_400_000

/** Whether a later call with the same key may go on with this run: Undo still takes it back whole. */
export function continuable(ctx: FakeContext, runId: string, key: KeyOwner): boolean {
	const line = agentLines(ctx).find((row) => liveRunOf(row) === runId)
	return (
		line !== undefined &&
		!isUndone(line) &&
		line.actor === key.label &&
		line.userId === key.userId &&
		ctx.now() - Number(line.createdAt) < GOES_ON_MS &&
		isUntouched(ctx, rowsOfRun(ctx, runId))
	)
}

/** Writes the line for one agent's run; `rows` are all it changed. A run that goes on keeps its line. */
export function logAgentChange(
	ctx: FakeContext,
	by: KeyOwner,
	runId: string,
	{ keeps, ...change }: AgentChange,
	rows: RunRows,
	continued = false,
): void {
	noteAfter(ctx, rows)
	if (continued) {
		const line = agentLines(ctx).find((row) => liveRunOf(row) === runId)
		if (line) {
			ctx.db.patch(line._id, { summary: change.summary })
			return
		}
	}
	ctx.db.insert("auditLog", {
		...change,
		actor: by.label,
		userId: by.userId,
		householdId: ctx.db.all("households")[0]?._id,
		details: { runId, agent: true, ...(keeps ? {} : { live: runId }) } satisfies Details,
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
		const undo = isUndone(line) ? "done" : canUndo(line, ctx.now()) ? "can" : "gone"
		return { ...item, runId: liveRunOf(line), undo }
	})
	return { ...feed, items }
}

/** The demo's Undo. For an agent's run it also checks that nothing changed since, and turns its line. */
function undoRun(ctx: FakeContext, args: { runId: string }) {
	const undo = () =>
		changeLogHandlers["changeLog:undoRunPublic"](ctx, args as never) as {
			receipt?: { operationId: string }
		}
	const line = agentLines(ctx).find((row) => liveRunOf(row) === args.runId)
	if (!line) return undo()
	checkUntouched(ctx, rowsOfRun(ctx, args.runId))
	const result = undo()
	const inverse = result.receipt?.operationId
	if (!inverse) return result
	const rows = rowsOfRun(ctx, inverse)
	checkPlan(ctx, rows)
	noteAfter(ctx, rows)
	ctx.db.patch(line._id, {
		details: { ...detailsOf(line), live: inverse, undone: !isUndone(line) },
	})
	return result
}

export const agentActivityHandlers: FakeHandlers = {
	"activityFeed:getHouseholdActivity": activity,
	"changeLog:undoRunPublic": undoRun,
}
