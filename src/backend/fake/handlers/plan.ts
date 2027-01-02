// Fake Plan reads (mealSlots:*), shaped like the backend: the calendar reads hydrate recipes, list
// a slot's dishes only when it has several, and keep alternatives by position. The writes live in
// ./plan-writes.ts, ./plan-clear.ts and ./plan-move.ts. The add-meal picker's `recipes:cards` and `recipes:search`
// are the Library's to fake (docs/owners.md); Plan's tests use `pickerRecipeFakes` from
// fixtures/household/plan.ts.
import type { FakeDoc } from "../db"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { clashesOf } from "./kitchen-board"
import { acceptAllergyClash, openClashes } from "./plan-allergy"
import { clearCalendarRange } from "./plan-clear"
import { moveCalendarSlots } from "./plan-move"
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
	const { _id, slug, title, imageUrl, thumbUrl, times, timesMade, lastMadeAt } = recipe
	const { cutoutUrl, cutoutThumbUrl } = recipe
	const pictures = { imageUrl, thumbUrl, cutoutUrl, cutoutThumbUrl }
	return { _id, slug, title, ...pictures, times, timesMade, lastMadeAt }
}

function hydrate(ctx: FakeContext, slot: FakeDoc) {
	const dishes = dishesOf(slot)
	const alternatives =
		(slot.alternatives as Array<{ recipeId: string; rank?: number; reason?: string }>) ?? []
	return {
		...slot,
		recipe: summary(ctx, slot.recipeId),
		allergyClashes: dishes.length === 1 ? openClashes(slot, dishes[0]) : undefined,
		dishesResolved:
			dishes.length > 1
				? dishes.map((d) => ({
						dishId: d.dishId,
						recipeId: d.recipeId,
						title: d.recipeId ? summary(ctx, d.recipeId)?.title : d.title,
						status: d.status ?? slot.status,
						recipe: summary(ctx, d.recipeId),
						allergyClashes: openClashes(slot, d),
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

/** What comes onto the plan is looked at for what somebody here can't eat, as the backend does on every read. */
function putOn(ctx: FakeContext, args: Parameters<typeof replaceSlot>[1]) {
	const before = args.slotId ? ctx.db.get(args.slotId) : null
	const known = new Set(before ? dishesOf(before).map((dish) => dish.dishId) : [])
	const answer = replaceSlot(ctx, args)
	const slot = "slotId" in answer ? ctx.db.get(answer.slotId) : null
	if (!slot) return answer
	const dishes = dishesOf(slot).map((dish) => {
		const recipe = dish.recipeId && !known.has(dish.dishId) ? ctx.db.get(dish.recipeId) : null
		const allergyClashes = recipe ? clashesOf(ctx, recipe) : []
		return allergyClashes.length ? { ...dish, allergyClashes } : dish
	})
	ctx.db.patch(slot._id, { dishes })
	return answer
}

export const planHandlers: FakeHandlers = {
	"mealSlots:listUpcomingCalendar": (
		ctx: FakeContext,
		args: { from?: string; to?: string; days?: number },
	) => {
		const from = args.from ?? utcToday(ctx.now())
		const to = args.to ?? utcToday(Date.parse(from) + (args.days ?? 7) * 86_400_000)
		const slots = live(ctx).filter((s) => String(s.date) >= from && String(s.date) <= to)
		return {
			householdId: "fake",
			from,
			to,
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
	"mealSlots:acceptAllergyClash": acceptAllergyClash,
	"mealSlots:batchSetSlotStatus": batchSetSlotStatus,
	"mealSlots:saveCookFeedback": saveCookFeedback,
	"mealSlots:swapSlotAlternative": swapSlotAlternative,
	"mealSlots:deleteSlot": deleteSlot,
	"mealSlots:clearCalendarRange": clearCalendarRange,
	"mealSlots:replaceSlot": putOn,
	"mealSlots:moveCalendarSlots": moveCalendarSlots,
}
