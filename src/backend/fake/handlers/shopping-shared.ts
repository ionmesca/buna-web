// Helpers both fake Shopping files share: the backend's version rule, run ids, the open list.
import type { FakeDoc } from "../db"
import type { FakeContext } from "../live-queries"
import { sequenced } from "../sequence"

/** The backend's document version: last update, else creation (convex/expectedVersion.ts). */
export const versionOf = (doc: FakeDoc) =>
	typeof doc.updatedAt === "number" ? doc.updatedAt : doc._creationTime

let runCounter = 0
/** The caller's run id (the web passes its operation id), else a fresh one. */
export const runIdFor = (changeRunId?: string) => {
	runCounter += 1
	return changeRunId?.trim() || `change_${sequenced(runCounter)}`
}

export const reversible = (runId: string) => ({
	outcome: "applied",
	operationId: runId,
	recovery: { class: "reversible", undoHandle: runId },
})

export const openList = (ctx: FakeContext) =>
	ctx.db.all("shoppingLists").find((row) => row.status !== "done")

export const liveItems = (ctx: FakeContext, listId: string) =>
	ctx.db
		.all("shoppingItems")
		.filter((row) => row.listId === listId && row.archivedAt === undefined && !row.rejectedAt)
