// The fake household activity feed (activityFeed.ts `getHouseholdActivity`): the seeded audit rows,
// newest first, 20 a page by default (50 at most), with an offset cursor. A collection delete is
// restorable while the collection is still deleted at that same moment, as the backend decides it.
import type { FakeContext, FakeHandlers } from "../live-queries"

function householdActivity(ctx: FakeContext, args: { limit?: number; cursor?: string }) {
	const deletedAt = new Map(
		ctx.db
			.all("recipeCollections")
			.filter((row) => row.deletedAt !== undefined)
			.map((row) => [row._id, row.deletedAt]),
	)
	const items = ctx.db
		.all("auditLog")
		.map((row) => ({
			id: row._id,
			actor: row.actor,
			summary: row.summary,
			entityType: row.entityType,
			entityId: row.entityId,
			createdAt: row.createdAt,
			reason: row.reason,
			runId: row.runId,
			canRestore:
				row.entityType === "collection"
					? row.action === "delete" && deletedAt.get(String(row.entityId)) === row.createdAt
					: undefined,
		}))
		.sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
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
