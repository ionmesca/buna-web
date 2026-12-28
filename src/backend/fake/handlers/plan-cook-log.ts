// The cook path's side effect on recipes, as the backend's `cookLogs.recordCookEventTx` moves it: a
// dish marked cooked adds one to its recipe's `timesMade` and moves `lastMadeAt` forward; a dish
// marked not cooked takes one away (never below zero). One event per dish per request id, so a
// retried cook under the same `requestId` counts once. Like the backend, Undo restores the meal but
// leaves the counts alone (`changeLog.undoRunPublic` reverses slot snapshots, not cook logs).
import type { FakeContext } from "../live-queries"
import { callerId } from "./household"

const TABLE = "cookLogs"

export function recordCookEvents(
	ctx: FakeContext,
	slotId: string,
	dishes: Array<{ dishId: string; recipeId?: string }>,
	action: "cook" | "uncook",
	requestId: string | undefined,
): void {
	const eventType = action === "cook" ? "cooked" : "uncooked"
	const now = ctx.now()
	for (const dish of dishes) {
		if (!dish.recipeId) continue
		const key = requestId
			? `slot:${slotId}:dish:${dish.dishId}:${eventType}:req:${requestId}`
			: `slot:${slotId}:dish:${dish.dishId}:${eventType}:${now}`
		if (ctx.db.all(TABLE).some((row) => row.occurrenceKey === key)) continue
		const userId = callerId(ctx.db)
		ctx.db.insert(TABLE, {
			occurrenceKey: key,
			eventType,
			recipeId: dish.recipeId,
			slotId,
			userId,
			occurredAt: now,
		})
		const recipe = ctx.db.get(dish.recipeId)
		if (!recipe || recipe.deletedAt !== undefined) continue
		const times = typeof recipe.timesMade === "number" ? recipe.timesMade : 0
		const last = typeof recipe.lastMadeAt === "number" ? recipe.lastMadeAt : 0
		ctx.db.patch(
			dish.recipeId,
			action === "cook"
				? { timesMade: times + 1, lastMadeAt: Math.max(last, now) }
				: { timesMade: Math.max(0, times - 1) },
		)
	}
}
