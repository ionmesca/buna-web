// Fake Shopping functions: the active list, its share link, the public shared list, and the line
// writes (check, add, remove, batch check/archive, grouping), each with a change row so Undo can
// reverse it, and the backend's refusals (expected version, no-op answers, unknown ids).
// The Pantry half lives in shopping-pantry.ts and is merged in here.

import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { sequenced } from "../sequence"
import { recordChange } from "./change-log"
import { requireOwner } from "./household"
import { pantryHandlers } from "./shopping-pantry"
import { liveItems, openList, reversible, runIdFor, versionOf } from "./shopping-shared"

/** What the backend shows someone with the link, and nothing more. */
const SHARED_FIELDS = [
	"_id",
	"_creationTime",
	"name",
	"displayName",
	"amount",
	"unit",
	"amounts",
	"category",
	"checked",
	"sortOrder",
	"imageUrl",
	"ingredientVisual",
	"recipeSources",
	"sources",
	"updatedAt",
	"status",
	"layoutConfig",
	"syncStaleSince",
]
const forGuests = (doc: FakeDoc) =>
	Object.fromEntries(Object.entries(doc).filter(([field]) => SHARED_FIELDS.includes(field)))

const withoutToken = ({ shareToken: _token, ...list }: FakeDoc) => list

function requireItem(ctx: FakeContext, itemId: string, listId?: string) {
	const item = ctx.db.get(itemId)
	if (!item || (listId && item.listId !== listId))
		throw fakeDomainError("not_found", "Shopping item not found.")
	return item
}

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
	if (item.archivedAt !== undefined)
		return { success: false, reason: "archived", message: "That item can't be changed any more." }
	const runId = runIdFor(args.changeRunId)
	const receipt = { outcome: "applied", recovery: { class: "reversible", undoHandle: runId } }
	if (item.checked === args.checked) return { success: true, unchanged: true, runId, receipt }
	recordChange(ctx, runId, item._id, { checked: item.checked, updatedAt: item.updatedAt })
	ctx.db.patch(item._id, { checked: args.checked, updatedAt: Math.max(ctx.now(), current + 1) })
	return { success: true, runId, receipt }
}

interface AddArgs {
	listId: string
	name: string
	category?: string
	changeRunId?: string
}

function addItem(ctx: FakeContext, args: AddArgs) {
	const list = ctx.db.get(args.listId)
	if (!list) throw fakeDomainError("not_found", "Shopping list not found.")
	const runId = runIdFor(args.changeRunId)
	const key = args.name.trim().toLowerCase()
	const existing = liveItems(ctx, args.listId).find((row) => String(row.name).toLowerCase() === key)
	if (existing) return { itemId: existing._id, merged: true, runId, receipt: reversible(runId) }
	const itemId = ctx.db.insert("shoppingItems", {
		listId: args.listId,
		name: args.name.trim(),
		category: args.category ?? "other",
		checked: false,
		source: "manual",
		sources: [{ itemId: "", origin: { kind: "you" } }],
	})
	ctx.db.patch(itemId, { sources: [{ itemId, origin: { kind: "you" } }] })
	// Undo of an add takes the row off the list again.
	recordChange(ctx, runId, itemId, { archivedAt: ctx.now() })
	return { itemId, merged: false, didInsert: true, runId, receipt: reversible(runId) }
}

function deleteItem(
	ctx: FakeContext,
	args: { listId: string; itemId: string; changeRunId?: string },
) {
	const item = requireItem(ctx, args.itemId, args.listId)
	const runId = runIdFor(args.changeRunId)
	recordChange(ctx, runId, item._id, {
		archivedAt: item.archivedAt,
		rejectedAt: item.rejectedAt,
		updatedAt: item.updatedAt,
	})
	ctx.db.patch(item._id, { archivedAt: ctx.now(), rejectedAt: ctx.now(), updatedAt: ctx.now() })
	return {
		success: true,
		runId,
		receipt: {
			outcome: "applied",
			operationId: runId,
			recovery: { class: "restorable", restoreDoor: "restore_shopping_items" },
		},
	}
}

interface BatchArgs {
	listId: string
	changeRunId?: string
	payload: {
		action: "check" | "archive"
		checked?: boolean
		selector: { itemIds?: string[]; checked?: boolean }
	}
}

function batchUpdateItems(ctx: FakeContext, args: BatchArgs) {
	if (!ctx.db.get(args.listId)) throw fakeDomainError("not_found", "Shopping list not found.")
	const runId = runIdFor(args.changeRunId)
	const { itemIds, checked: onlyChecked } = args.payload.selector
	const wanted = new Set(itemIds ?? [])
	let changed = 0
	let matched = 0
	for (const item of liveItems(ctx, args.listId)) {
		if (!wanted.has(item._id)) continue
		if (onlyChecked !== undefined && item.checked !== onlyChecked) continue
		matched += 1
		const before = { checked: item.checked, archivedAt: item.archivedAt, updatedAt: item.updatedAt }
		if (args.payload.action === "check") {
			const checked = args.payload.checked ?? true
			if (item.checked === checked) continue
			ctx.db.patch(item._id, { checked, updatedAt: ctx.now() })
		} else ctx.db.patch(item._id, { archivedAt: ctx.now(), updatedAt: ctx.now() })
		recordChange(ctx, runId, item._id, before)
		changed += 1
	}
	return { success: true, runId, matched, changed, receipt: reversible(runId) }
}

function createOrGetActiveList(ctx: FakeContext) {
	const list = openList(ctx)
	if (list) return { created: false, listId: list._id }
	const household = ctx.db.all("households")[0]
	const listId = ctx.db.insert("shoppingLists", {
		householdId: household?._id ?? "",
		status: "active",
		name: "Groceries",
	})
	return { created: true, listId }
}

function updateList(
	ctx: FakeContext,
	args: { listId: string; layoutConfig?: { groupBy?: string } },
) {
	const list = ctx.db.get(args.listId)
	if (!list) throw fakeDomainError("not_found", "Shopping list not found.")
	const layoutConfig = { ...(list.layoutConfig as object | undefined), ...args.layoutConfig }
	ctx.db.patch(list._id, { layoutConfig, updatedAt: ctx.now() })
	return { success: true }
}

function getByShareToken(ctx: FakeContext, args: { shareToken: string }) {
	const list = ctx.db.all("shoppingLists").find((row) => row.shareToken === args.shareToken)
	if (!list) return null
	const household = ctx.db.get(String(list.householdId))
	return {
		household: household
			? { name: household.name, measurementSystem: household.measurementSystem }
			: null,
		list: forGuests(list),
		items: liveItems(ctx, list._id).map(forGuests),
	}
}

/** Anyone with the link may tick a line of that list, and nothing else. */
function tickItem(
	ctx: FakeContext,
	args: { shareToken: string; itemId: string; checked: boolean },
) {
	const list = ctx.db
		.all("shoppingLists")
		.find((row) => row.shareToken === args.shareToken && row.status !== "done")
	if (!list) throw fakeDomainError("not_found", "This link doesn't lead to a list.")
	if (ctx.db.get(args.itemId)?.listId !== list._id) return { success: false }
	const { itemId } = args
	const checked = args.checked === true
	return { success: toggleItem(ctx, { itemId, checked }).success === true }
}

let resets = 0
function resetLink(ctx: FakeContext, args: { householdId: string }) {
	requireOwner(ctx.db, args.householdId)
	const list = openList(ctx)
	if (typeof list?.shareToken !== "string") return { reset: false }
	resets += 1
	ctx.db.patch(list._id, { shareToken: `share_${sequenced(resets)}` })
	return { reset: true }
}

export const shoppingHandlers: FakeHandlers = {
	"shoppingLists:getActiveListByHousehold": (ctx: FakeContext) => {
		const list = openList(ctx)
		return list ? { list: withoutToken(list), items: liveItems(ctx, list._id) } : null
	},
	"shoppingLists:getActiveListShareCredential": (ctx: FakeContext) => {
		const list = openList(ctx)
		return list && typeof list.shareToken === "string"
			? { listId: list._id, shareToken: list.shareToken }
			: null
	},
	"shoppingLists:getByShareToken": getByShareToken,
	"sharedShoppingList:tickItem": tickItem,
	"sharedShoppingList:resetLink": resetLink,
	"shoppingLists:createOrGetActiveList": createOrGetActiveList,
	"shoppingLists:updateList": updateList,
	"shoppingItems:toggleItem": toggleItem,
	"shoppingItems:addItem": addItem,
	"shoppingItems:deleteItem": deleteItem,
	"shoppingItems:batchUpdateItems": batchUpdateItems,
	...pantryHandlers,
}
