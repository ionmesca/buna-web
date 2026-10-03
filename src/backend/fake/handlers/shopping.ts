// Fake Shopping functions: the active list read and the check-off write, with the backend's
// expected-version refusal, its no-op answer, and a change row so Undo can reverse the check.
// Each Shopping package test adds the functions it needs here.

import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { recordChange } from "./change-log"

/** The backend's document version: last update, else creation (convex/expectedVersion.ts). */
export const versionOf = (doc: FakeDoc) =>
	typeof doc.updatedAt === "number" ? doc.updatedAt : doc._creationTime

let runCounter = 0

interface ToggleArgs {
	itemId: string
	checked: boolean
	expectedVersion?: number
	changeRunId?: string
}

function toggleItem(ctx: FakeContext, args: ToggleArgs) {
	const item = ctx.db.get(args.itemId)
	if (!item) throw fakeDomainError("not_found", "That item is no longer on the list.")
	const current = versionOf(item)
	if (args.expectedVersion !== undefined && args.expectedVersion !== current)
		return {
			ok: false,
			currentVersion: current,
			error: {
				code: "version_conflict",
				message: `${args.itemId} changed since you read it. Re-read it and retry against version ${current}.`,
			},
			receipt: { outcome: "refused" },
		}
	runCounter += 1
	const runId = args.changeRunId?.trim() || `change_${runCounter}`
	const receipt = { outcome: "applied", recovery: { class: "reversible", undoHandle: runId } }
	if (item.checked === args.checked) return { success: true, unchanged: true, runId, receipt }
	recordChange(ctx, runId, item._id, { checked: item.checked, updatedAt: item.updatedAt })
	ctx.db.patch(item._id, { checked: args.checked, updatedAt: Math.max(ctx.now(), current + 1) })
	return { success: true, runId, receipt }
}

export const shoppingHandlers: FakeHandlers = {
	"shoppingLists:getActiveListByHousehold": (ctx: FakeContext) => {
		const list = ctx.db.all("shoppingLists").find((row) => row.status !== "done")
		if (!list) return null
		const items = ctx.db
			.all("shoppingItems")
			.filter((row) => row.listId === list._id && row.archivedAt === undefined)
		return { list, items }
	},
	"shoppingItems:toggleItem": toggleItem,
}
