// Fake Read-page functions: a recipe by id or slug (archived ones only when asked), its cook logs,
// the compact pantry, and the writes Read makes: a manual cook log (idempotent by key, bumps the made
// count) and adding missing ingredients (active list, then one item per ingredient, undoable by run).
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { recordChange } from "./change-log"

const live = (doc: FakeDoc | null) => (doc && doc.deletedAt === undefined ? doc : null)

function getById(ctx: FakeContext, args: { id: string; includeDeleted?: boolean }) {
	const doc = ctx.db.get(args.id)
	if (!doc || !doc._id.startsWith("recipes_")) return null
	return args.includeDeleted ? doc : live(doc)
}

function createManualLog(
	ctx: FakeContext,
	args: {
		recipeId: string
		occurredAt?: number
		idempotencyKey?: string
		note?: string
		metadata?: unknown
	},
) {
	const recipe = live(ctx.db.get(args.recipeId))
	if (!recipe) throw fakeDomainError("not_found", "Recipe not found.")
	const receipt = {
		outcome: "applied",
		recovery: { class: "compensatable", compensator: "remove_cook_log" },
	}
	const existing = args.idempotencyKey
		? ctx.db.all("cookLogs").find((row) => row.idempotencyKey === args.idempotencyKey)
		: undefined
	if (existing)
		return { inserted: false, eventId: existing._id, occurredAt: existing.occurredAt, receipt }
	const occurredAt = args.occurredAt ?? ctx.now()
	const eventId = ctx.db.insert("cookLogs", {
		recipeId: args.recipeId,
		eventType: "manual",
		occurredAt,
		note: args.note,
		metadata: args.metadata,
		idempotencyKey: args.idempotencyKey,
	})
	const lastMadeAt = typeof recipe.lastMadeAt === "number" ? recipe.lastMadeAt : 0
	ctx.db.patch(recipe._id, {
		timesMade: (typeof recipe.timesMade === "number" ? recipe.timesMade : 0) + 1,
		lastMadeAt: Math.max(lastMadeAt, occurredAt),
	})
	return { inserted: true, eventId, occurredAt, receipt }
}

function activeList(ctx: FakeContext) {
	return ctx.db.all("shoppingLists").find((row) => row.status !== "done")
}

let runCounter = 0

function addItem(
	ctx: FakeContext,
	args: { listId: string; name: string; amount?: number; changeRunId?: string } & Record<
		string,
		unknown
	>,
) {
	if (!ctx.db.get(args.listId)) throw fakeDomainError("not_found", "List not found.")
	runCounter += 1
	const runId = args.changeRunId?.trim() || `change_add_${runCounter}`
	const receipt = { outcome: "applied", recovery: { class: "reversible", undoHandle: runId } }
	const same = ctx.db
		.all("shoppingItems")
		.find(
			(row) => row.listId === args.listId && row.name === args.name && row.archivedAt === undefined,
		)
	if (same && same.changeRunId === runId) {
		// The same tap restating its amount (a retry), never a second line.
		ctx.db.patch(same._id, { amount: args.amount })
		return { itemId: same._id, merged: true, didInsert: false, runId, receipt }
	}
	const { listId: _l, changeRunId: _c, intent: _i, ...fields } = args
	const itemId = ctx.db.insert("shoppingItems", {
		...fields,
		listId: args.listId,
		checked: false,
		changeRunId: runId,
	})
	recordChange(ctx, runId, itemId, { archivedAt: ctx.now() })
	return { itemId, merged: false, didInsert: true, runId, receipt }
}

export const recipeHandlers: FakeHandlers = {
	"recipes:getById": getById,
	"recipes:getBySlug": (ctx: FakeContext, args: { slug: string }) =>
		ctx.db.all("recipes").find((row) => row.slug === args.slug && row.deletedAt === undefined) ??
		null,
	"cookLogs:listCookLogs": (ctx: FakeContext, args: { recipeId?: string }) => ({
		events: ctx.db
			.all("cookLogs")
			.filter((row) => !args.recipeId || row.recipeId === args.recipeId)
			.sort((a, b) => Number(b.occurredAt ?? 0) - Number(a.occurredAt ?? 0)),
	}),
	"cookLogs:createManualLog": createManualLog,
	"pantryItems:listItems": (ctx: FakeContext) => ({ items: ctx.db.all("pantryItems") }),
	"shoppingLists:createOrGetActiveList": (ctx: FakeContext) => {
		const list = activeList(ctx)
		if (list) return { created: false, listId: list._id }
		return {
			created: true,
			listId: ctx.db.insert("shoppingLists", { status: "active", name: "Groceries" }),
		}
	},
	"shoppingItems:addItem": addItem,
}
