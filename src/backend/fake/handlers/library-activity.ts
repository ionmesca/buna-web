// The fake household activity feed (activityFeed.ts `getHouseholdActivity`): audit rows (their
// reason and run id inside `details`, as the backend writes them) and cook logs, merged newest
// first, 20 a page by default (50 at most), with an offset cursor. A collection delete is
// restorable while the collection is still deleted at that same moment, as the backend decides it.
// `logCollectionEvent` is how the fake's collection writes leave their line.
import type { FakeDoc } from "../db"
import type { FakeContext, FakeHandlers } from "../live-queries"

const detail = (row: FakeDoc, key: "reason" | "runId") => {
	const details = row.details as Record<string, unknown> | undefined
	const value = details?.[key]
	return typeof value === "string" ? value : undefined
}

/** One audit line for a collection write (the backend's `Created collection “Soups”`). */
export function logCollectionEvent(
	ctx: FakeContext,
	event: { action: "create" | "delete"; collection: FakeDoc; runId: string; at: number },
) {
	const name = String(event.collection.name)
	ctx.db.insert("auditLog", {
		householdId: event.collection.householdId,
		actor: "you",
		action: event.action,
		entityType: "collection",
		entityId: event.collection._id,
		summary: `${event.action === "create" ? "Created" : "Deleted"} collection “${name}”`,
		details: { runId: event.runId },
		createdAt: event.at,
	})
}

function cookItems(ctx: FakeContext) {
	return ctx.db.all("cookLogs").map((row) => {
		const recipe = ctx.db.get(String(row.recipeId))
		const title = recipe && !recipe.deletedAt ? String(recipe.title) : "recipe"
		return {
			id: row._id,
			actor: row.actor ?? "unknown",
			summary: row.eventType === "cooked" ? `Cooked ${title}` : `Marked ${title} as made`,
			entityType: "recipe",
			entityId: String(row.recipeId),
			createdAt: row.occurredAt,
		}
	})
}

function householdActivity(ctx: FakeContext, args: { limit?: number; cursor?: string }) {
	const deletedAt = new Map(
		ctx.db
			.all("recipeCollections")
			.filter((row) => row.deletedAt !== undefined)
			.map((row) => [row._id, row.deletedAt]),
	)
	const audit = ctx.db.all("auditLog").map((row) => ({
		id: row._id,
		actor: row.actor,
		summary: row.summary,
		entityType: row.entityType,
		entityId: row.entityId,
		createdAt: row.createdAt,
		reason: detail(row, "reason"),
		runId: detail(row, "runId"),
		canRestore:
			row.entityType === "collection"
				? row.action === "delete" && deletedAt.get(String(row.entityId)) === row.createdAt
				: undefined,
	}))
	const items = [...audit, ...cookItems(ctx)].sort(
		(a, b) => Number(b.createdAt) - Number(a.createdAt),
	)
	const limit = Math.min(Math.max(args.limit ?? 20, 1), 50)
	const start = args.cursor ? Number(args.cursor) : 0
	const hasMore = items.length > start + limit
	return {
		items: items.slice(start, start + limit),
		hasMore,
		cursor: hasMore ? String(start + limit) : undefined,
	}
}

export const libraryActivityHandlers: FakeHandlers = {
	"activityFeed:getHouseholdActivity": householdActivity,
}
