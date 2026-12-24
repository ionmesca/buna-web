// Stand-ins for the functions the Read page calls but other packages own (docs/owners.md › Fake
// backend): cook logs (S7) and the active list, its lines and the pantry (S4). Never registered in
// ./index.ts; a Read test passes `withRecipeNeighbours(fakeHandlers)`, which fills only the names
// no owner has registered yet, so once S4's and S7's fakes are in the registry the tests run against
// theirs. Shapes mirror the owners' fakes (pkg/s4 shopping.ts, pkg/s7 cook.ts): an add merges into
// a live line of the same name, an insert records a change so Undo hides it, and amounts are not
// kept (a test that cares about amounts reads the mutation's arguments).
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { sequenced } from "../sequence"
import { recordChange } from "./change-log"

let runCounter = 0
const runIdFor = (changeRunId?: string) => {
	runCounter += 1
	return changeRunId?.trim() || `change_${sequenced(runCounter)}`
}

const openList = (ctx: FakeContext) =>
	ctx.db.all("shoppingLists").find((row) => row.status !== "done")

function addItem(ctx: FakeContext, args: { listId: string; name: string; changeRunId?: string }) {
	if (!ctx.db.get(args.listId)) throw fakeDomainError("not_found", "Shopping list not found.")
	const runId = runIdFor(args.changeRunId)
	const receipt = { outcome: "applied", recovery: { class: "reversible", undoHandle: runId } }
	const key = args.name.trim().toLowerCase()
	const existing = ctx.db
		.all("shoppingItems")
		.find(
			(row) =>
				row.listId === args.listId &&
				row.archivedAt === undefined &&
				String(row.name).toLowerCase() === key,
		)
	if (existing) return { itemId: existing._id, merged: true, runId, receipt }
	const itemId = ctx.db.insert("shoppingItems", {
		listId: args.listId,
		name: args.name.trim(),
		checked: false,
		source: "manual",
	})
	recordChange(ctx, runId, itemId, { archivedAt: ctx.now() })
	return { itemId, merged: false, didInsert: true, runId, receipt }
}

function createManualLog(
	ctx: FakeContext,
	args: { recipeId: string; occurredAt?: number; idempotencyKey?: string; note?: string },
) {
	const recipe = ctx.db.get(args.recipeId)
	if (!recipe) throw new Error(`Recipe not found: ${args.recipeId}`)
	const occurredAt = args.occurredAt ?? ctx.now()
	const key = args.idempotencyKey ?? `manual:${args.recipeId}:${occurredAt}`
	const existing = ctx.db.all("cookLogs").find((row) => row.occurrenceKey === key)
	if (existing) return { inserted: false, eventId: existing._id, occurredAt: existing.occurredAt }
	const eventId = ctx.db.insert("cookLogs", {
		recipeId: args.recipeId,
		eventType: "manual",
		occurrenceKey: key,
		occurredAt,
		note: args.note,
	})
	const times = typeof recipe.timesMade === "number" ? recipe.timesMade : 0
	const last = typeof recipe.lastMadeAt === "number" ? recipe.lastMadeAt : 0
	ctx.db.patch(recipe._id, { timesMade: times + 1, lastMadeAt: Math.max(last, occurredAt) })
	return { inserted: true, eventId, occurredAt }
}

const neighbours: FakeHandlers = {
	"cookLogs:createManualLog": createManualLog,
	"cookLogs:listCookLogs": (ctx: FakeContext, args: { recipeId?: string }) => ({
		events: ctx.db
			.all("cookLogs")
			.filter((row) => !args.recipeId || row.recipeId === args.recipeId)
			.sort((a, b) => Number(b.occurredAt ?? 0) - Number(a.occurredAt ?? 0)),
		hasMore: false,
	}),
	"pantryItems:listItems": (ctx: FakeContext) => ({ items: ctx.db.all("pantryItems") }),
	"shoppingLists:createOrGetActiveList": (ctx: FakeContext) => {
		const list = openList(ctx)
		if (list) return { created: false, listId: list._id }
		return {
			created: true,
			listId: ctx.db.insert("shoppingLists", { status: "active", name: "Groceries" }),
		}
	},
	"shoppingItems:addItem": addItem,
}

/** `handlers` plus a stand-in for each Read-page neighbour no owner has registered. */
export function withRecipeNeighbours(handlers: FakeHandlers): FakeHandlers {
	const missing = Object.entries(neighbours).filter(([name]) => !(name in handlers))
	return { ...handlers, ...Object.fromEntries(missing) }
}
