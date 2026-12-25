// Fake Pantry functions: the inventory, its writes, and "Already in your pantry" (staples the
// planned meals leaned on, flagged `excluded` in the seed) with "I'm out", which takes the staple
// off the pantry and puts its line on the list under one run, so one Undo takes both back.

import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { recordChange } from "./change-log"
import { liveItems, openList, reversible, runIdFor, versionOf } from "./shopping-shared"

const livePantry = (ctx: FakeContext) =>
	ctx.db
		.all("pantryItems")
		.filter((row) => row.removedAt === undefined)
		.sort(
			(a, b) =>
				String(a.category).localeCompare(String(b.category)) ||
				String(a.name).localeCompare(String(b.name)),
		)

function requirePantry(ctx: FakeContext, itemId: string) {
	const item = ctx.db.get(itemId)
	if (!item) throw fakeDomainError("not_found", "Pantry item not found.")
	return item
}

function pantryOut(ctx: FakeContext, args: { pantryItemId: string }) {
	const item = requirePantry(ctx, args.pantryItemId)
	const alreadyOut = item.removedAt !== undefined
	const list = openList(ctx)
	const name = String(item.displayName ?? item.name)
	const covered = list
		? liveItems(ctx, list._id).some((row) => String(row.name).toLowerCase() === name.toLowerCase())
		: false
	if (alreadyOut && covered) return { success: true, alreadyOut, itemIds: [] }
	if (!list) throw fakeDomainError("not_found", "No open shopping list.")
	const runId = runIdFor()
	if (!alreadyOut) {
		recordChange(ctx, runId, item._id, { removedAt: undefined, updatedAt: item.updatedAt })
		ctx.db.patch(item._id, { removedAt: ctx.now(), updatedAt: ctx.now() })
	}
	const itemId = ctx.db.insert("shoppingItems", {
		listId: list._id,
		name,
		category: item.category ?? "other",
		imageUrl: item.imageUrl,
		checked: false,
		source: "recipe",
	})
	recordChange(ctx, runId, itemId, { archivedAt: ctx.now() })
	return {
		success: true,
		alreadyOut,
		itemIds: [itemId],
		listId: list._id,
		runId,
		receipt: reversible(runId),
	}
}

interface NewPantryItem {
	name: string
	category?: string
	confidence?: "staple" | "usual"
}

function addBatch(ctx: FakeContext, args: { items: NewPantryItem[]; changeRunId?: string }) {
	const runId = runIdFor(args.changeRunId)
	const all = ctx.db.all("pantryItems")
	for (const entry of args.items) {
		const name = entry.name.trim()
		const existing = all.find((row) => String(row.name).toLowerCase() === name.toLowerCase())
		if (existing && existing.removedAt === undefined) continue
		if (existing) {
			recordChange(ctx, runId, existing._id, { removedAt: existing.removedAt })
			ctx.db.patch(existing._id, { removedAt: undefined, updatedAt: ctx.now() })
			continue
		}
		const id = ctx.db.insert("pantryItems", {
			householdId: ctx.db.all("households")[0]?._id,
			name,
			category: entry.category ?? "other",
			confidence: entry.confidence ?? "usual",
		})
		recordChange(ctx, runId, id, { removedAt: ctx.now() })
	}
	return { success: true, runId, receipt: reversible(runId) }
}

interface UpdateArgs {
	itemId: string
	patch: { confidence?: "staple" | "usual" }
	expectedVersion?: number
	changeRunId?: string
}

function updateItem(ctx: FakeContext, args: UpdateArgs) {
	const item = requirePantry(ctx, args.itemId)
	const current = versionOf(item)
	if (args.expectedVersion !== undefined && args.expectedVersion !== current)
		return {
			ok: false,
			currentVersion: current,
			error: { code: "version_conflict", message: "This pantry item changed since you read it." },
		}
	const runId = runIdFor(args.changeRunId)
	recordChange(ctx, runId, item._id, { confidence: item.confidence, updatedAt: item.updatedAt })
	ctx.db.patch(item._id, { ...args.patch, updatedAt: Math.max(ctx.now(), current + 1) })
	return { success: true, runId, receipt: reversible(runId) }
}

function removeItem(ctx: FakeContext, args: { itemId: string; changeRunId?: string }) {
	const item = requirePantry(ctx, args.itemId)
	const runId = runIdFor(args.changeRunId)
	recordChange(ctx, runId, item._id, { removedAt: item.removedAt, updatedAt: item.updatedAt })
	ctx.db.patch(item._id, { removedAt: ctx.now(), updatedAt: ctx.now() })
	return { success: true, runId, receipt: reversible(runId) }
}

export const pantryHandlers: FakeHandlers = {
	"pantryItems:listItems": (ctx: FakeContext) => ({ items: livePantry(ctx) }),
	"pantryItems:addBatch": addBatch,
	"pantryItems:updateItem": updateItem,
	"pantryItems:removeItem": removeItem,
	"mealShoppingSync:pantryExclusions": (ctx: FakeContext) => ({
		items: livePantry(ctx)
			.filter((row) => row.excluded === true)
			.map((row) => ({
				id: row._id,
				name: String(row.name),
				pantryItemId: row._id,
				imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : undefined,
				category: typeof row.category === "string" ? row.category : undefined,
			}))
			.sort((a, b) => a.name.localeCompare(b.name)),
	}),
	"mealShoppingSync:pantryOut": pantryOut,
}
