// Fake cook logs (convex/cookLogs.ts): one event per occurrence key, so a retried write with the
// same idempotency key (or slot request id) records one cook, and a recorded cook moves the
// recipe's timesMade and lastMadeAt the way the backend does. The Cook package owns this file.

import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId } from "./household"

export interface CookEventArgs {
	recipeId: string
	eventType: "cooked" | "uncooked" | "manual" | "feedback"
	occurrenceKey: string
	occurredAt?: number
	slotId?: string
	note?: string
	sentiment?: "up" | "down" | "none"
	metadata?: unknown
}

/** recordCookEventTx: idempotent by occurrence key and event type. */
export function recordCookEvent(ctx: FakeContext, args: CookEventArgs) {
	const occurredAt = args.occurredAt ?? ctx.now()
	const existing = ctx.db
		.all("cookLogs")
		.find((row) => row.occurrenceKey === args.occurrenceKey && row.eventType === args.eventType)
	if (existing) return { inserted: false, eventId: existing._id, occurredAt: existing.occurredAt }
	const eventId = ctx.db.insert("cookLogs", { ...args, userId: callerId(ctx.db), occurredAt })
	const recipe = ctx.db.get(args.recipeId)
	if (recipe && (args.eventType === "cooked" || args.eventType === "manual")) {
		const times = typeof recipe.timesMade === "number" ? recipe.timesMade : 0
		const last = typeof recipe.lastMadeAt === "number" ? recipe.lastMadeAt : 0
		ctx.db.patch(recipe._id, { timesMade: times + 1, lastMadeAt: Math.max(last, occurredAt) })
	}
	if (recipe && args.eventType === "uncooked") {
		const times = typeof recipe.timesMade === "number" ? recipe.timesMade : 0
		ctx.db.patch(recipe._id, { timesMade: Math.max(0, times - 1) })
	}
	return { inserted: true, eventId, occurredAt }
}

interface ManualLogArgs {
	recipeId: string
	occurredAt?: number
	idempotencyKey?: string
	note?: string
	metadata?: unknown
}

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10)

function createManualLog(ctx: FakeContext, args: ManualLogArgs) {
	if (!ctx.db.get(args.recipeId)) throw new Error(`Recipe not found: ${args.recipeId}`)
	const occurredAt = args.occurredAt ?? ctx.now()
	const result = recordCookEvent(ctx, {
		recipeId: args.recipeId,
		eventType: "manual",
		occurrenceKey: args.idempotencyKey ?? `manual:${args.recipeId}:${dayKey(occurredAt)}`,
		occurredAt,
		note: args.note,
		metadata: args.metadata,
	})
	return {
		...result,
		eventType: "manual",
		receipt: {
			outcome: "applied",
			affected: [`${args.recipeId}:${dayKey(result.occurredAt as number)}`],
			operationId: `change_${result.eventId}`,
			recovery: { class: "compensatable", compensator: "remove_cook_log" },
		},
	}
}

function listCookLogs(ctx: FakeContext, args: { recipeId?: string; limit?: number }) {
	const limit = Math.min(Math.max(args.limit ?? 30, 1), 200)
	const rows = ctx.db
		.all("cookLogs")
		.filter((row) => !args.recipeId || row.recipeId === args.recipeId)
		.sort((a, b) => (b.occurredAt as number) - (a.occurredAt as number))
	return { events: rows.slice(0, limit), hasMore: rows.length > limit }
}

export const cookHandlers: FakeHandlers = {
	"cookLogs:createManualLog": createManualLog,
	"cookLogs:listCookLogs": listCookLogs,
}
