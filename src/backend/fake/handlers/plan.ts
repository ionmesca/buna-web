// Fake Plan reads (mealSlots:*), shaped like the backend: the calendar reads hydrate recipes, list
// a slot's dishes only when it has several, and keep alternatives by position. `recipes:list`
// (lean) and `recipes:search` serve the add-meal picker. The writes live in ./plan-writes.ts.
import type { FakeDoc } from "../db"
import type { FakeContext, FakeHandlers } from "../live-queries"
import {
	batchSetSlotStatus,
	deleteSlot,
	dishesOf,
	live,
	replaceSlot,
	saveCookFeedback,
	setSlotStatus,
	swapSlotAlternative,
} from "./plan-writes"

function summary(ctx: FakeContext, recipeId: unknown) {
	const recipe = typeof recipeId === "string" ? ctx.db.get(recipeId) : null
	if (!recipe || recipe.deletedAt !== undefined) return undefined
	const { _id, slug, title, imageUrl, times, timesMade, lastMadeAt } = recipe
	return { _id, slug, title, imageUrl, times, timesMade, lastMadeAt }
}

function hydrate(ctx: FakeContext, slot: FakeDoc) {
	const dishes = dishesOf(slot)
	const alternatives =
		(slot.alternatives as Array<{ recipeId: string; rank?: number; reason?: string }>) ?? []
	return {
		...slot,
		recipe: summary(ctx, slot.recipeId),
		dishesResolved:
			dishes.length > 1
				? dishes.map((d) => ({
						dishId: d.dishId,
						recipeId: d.recipeId,
						title: d.recipeId ? summary(ctx, d.recipeId)?.title : d.title,
						status: d.status ?? slot.status,
						recipe: summary(ctx, d.recipeId),
					}))
				: undefined,
		alternativesResolved: alternatives.map((a) => ({
			recipeId: a.recipeId,
			title: summary(ctx, a.recipeId)?.title ?? "Missing recipe",
			imageUrl: summary(ctx, a.recipeId)?.imageUrl,
			times: summary(ctx, a.recipeId)?.times,
			reason: a.reason,
			rank: a.rank,
		})),
	}
}

const utcToday = (now: number) => new Date(now).toISOString().slice(0, 10)

export const planHandlers: FakeHandlers = {
	"mealSlots:listUpcomingCalendar": (ctx: FakeContext, args: { from: string; to: string }) => {
		const slots = live(ctx).filter((s) => String(s.date) >= args.from && String(s.date) <= args.to)
		return {
			householdId: "fake",
			from: args.from,
			to: args.to,
			slots: slots.map((s) => hydrate(ctx, s)),
			count: slots.length,
		}
	},
	"mealSlots:listCalendarHistory": (ctx: FakeContext, args: { from?: string; to?: string }) => {
		const today = utcToday(ctx.now())
		const to = args.to ?? today
		const slots = live(ctx).filter(
			(s) =>
				String(s.date) >= (args.from ?? "") &&
				String(s.date) <= to &&
				(String(s.date) < today || s.status === "cooked" || s.status === "skipped"),
		)
		const dates = [...new Set(slots.map((s) => String(s.date)))].sort().reverse()
		return {
			householdId: "fake",
			from: args.from ?? "",
			to,
			days: dates.map((date) => ({
				date,
				slots: slots.filter((s) => s.date === date).map((s) => hydrate(ctx, s)),
			})),
		}
	},
	"mealSlots:setSlotStatus": setSlotStatus,
	"mealSlots:batchSetSlotStatus": batchSetSlotStatus,
	"mealSlots:saveCookFeedback": saveCookFeedback,
	"mealSlots:swapSlotAlternative": swapSlotAlternative,
	"mealSlots:deleteSlot": deleteSlot,
	"mealSlots:replaceSlot": replaceSlot,
	"recipes:list": (ctx: FakeContext, args: { limit?: number }) => {
		const rows = ctx.db.all("recipes").filter((r) => r.deletedAt === undefined)
		return {
			recipes: rows.slice(0, args.limit ?? 50),
			hasMore: rows.length > (args.limit ?? 50),
			cursor: null,
		}
	},
	"recipes:search": (ctx: FakeContext, args: { query: string; limit?: number }) => {
		const needle = args.query.trim().toLowerCase()
		return ctx.db
			.all("recipes")
			.filter((r) => r.deletedAt === undefined && String(r.title).toLowerCase().includes(needle))
			.slice(0, args.limit ?? 20)
	},
}
