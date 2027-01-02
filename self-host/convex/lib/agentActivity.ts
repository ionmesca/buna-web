// What a person's own agent changed, in Activity: one line per change with the key's name, which Undo
// takes back whole for as long as its change records are kept (lib/world.ts).
import type { FakeDoc } from "../../../src/backend/fake/db"
import { changeLogHandlers } from "../../../src/backend/fake/handlers/change-log"
import {
	activityPage,
	type Teller,
	type Told,
	undoOf,
} from "../../../src/backend/fake/handlers/library-activity"
import type { FakeContext, FakeHandlers } from "../../../src/backend/fake/live-queries"
import { checkPlan, checkUntouched, isUntouched, noteAfter, type RunRows } from "./agentUndo"

/** Just under how long change records are kept: a line never offers an Undo that is gone. */
const UNDO_MS = 29 * 86_400_000

export interface AgentChange {
	/** "Planned Dal for Tue, Jan 5": what the agent reads of it later. */
	summary: string
	/** What Activity tells of it. Not of cooking: the cook log does, as the person's whose agent it is. */
	told?: Told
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
			ctx.db.patch(line._id, change)
			return
		}
	}
	ctx.db.insert("auditLog", {
		...change,
		actor: by.label,
		by: { kind: "app", name: by.label } satisfies Teller,
		userId: by.userId,
		householdId: ctx.db.all("households")[0]?._id,
		details: { runId, agent: true, ...(keeps ? {} : { live: runId }) } satisfies Details,
		createdAt: ctx.now(),
	})
}

/** The demo's events; an agent's own line knows whether it can still be undone, or was. */
const activity = (ctx: FakeContext, args: { cursor?: string }) =>
	activityPage(ctx, args, (_, row) => {
		if (!detailsOf(row)?.agent) return undoOf(ctx, row)
		const runId = liveRunOf(row)
		if (runId && isUndone(row)) return { runId, state: "done" }
		return runId && canUndo(row, ctx.now()) ? { runId, state: "can" } : undefined
	})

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
	"activityEvents:list": activity,
	"changeLog:undoRunPublic": undoRun,
}
