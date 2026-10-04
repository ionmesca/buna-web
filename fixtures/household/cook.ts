// Ana's Kitchen at the stove: recipes with steps, timers and cook counts, a planned dinner of one
// dish and one of two dishes (rice, then katsu curry), and the household's last note. Also the
// fake recipe and meal-slot functions Cook's tests and stories run against, modelled on the
// backend's rules (convex/mealSlots.ts): a dish is cooked one at a time, feedback before cooked is
// refused, and a repeated cook under the same request id records one cook.
// The Cook package owns this file; the Plan and Recipe packages own their own fakes of these
// functions, so Cook passes these explicitly instead of registering them.
import type { FakeContext, FakeDb, FakeHandlers } from "../../src/backend/fake"
import { fakeDomainError } from "../../src/backend/fake"
import { recordCookEvent } from "../../src/backend/fake/handlers/cook"
import type { SeededHousehold } from "./index"

const step = (text: string, extra: Record<string, unknown> = {}) => ({ text, ...extra })
const ing = (name: string, amount?: number, unit?: string, notes?: string) => ({
	name,
	displayName: name,
	amount,
	unit,
	notes,
})

export interface SeededCook {
	recipes: {
		pancakes: string
		rice: string
		curry: string
		salmon: string
		limeWater: string
		ragu: string
	}
	slots: { tonight: string; curryNight: string }
	dishes: { pancakes: string; rice: string; curry: string }
	today: string
}

/** The local calendar day of `now`, as the backend's date keys read. */
export const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10)

export function seedCook(db: FakeDb, { householdId }: SeededHousehold, now: number): SeededCook {
	const recipe = (fields: Record<string, unknown>) =>
		db.insert("recipes", { householdId, servings: 4, ingredients: [], steps: [], ...fields })
	const pancakes = recipe({
		title: "Banana pancakes",
		timesMade: 11,
		ingredients: [
			ing("Ripe bananas", 3),
			ing("Eggs", 2),
			ing("Plain flour", 120, "g"),
			ing("Baking powder", 1, "tsp"),
			ing("Milk", 150, "ml"),
			ing("Butter", 1, "tbsp", "for the pan"),
		],
		steps: [
			step("Mash the bananas in a large bowl until almost smooth.", { ingredientIndices: [0] }),
			step(
				"Whisk in the eggs, then fold in the flour and baking powder until just combined. Rest for 5 minutes.",
				{
					ingredientIndices: [1, 2, 3],
					equipment: ["Large bowl", "Whisk"],
					tip: "Overmixing makes them tough.",
					timers: [{ id: "rest", label: "Rest the batter", durationMinutes: 5 }],
				},
			),
			step("Loosen the batter with the milk.", { ingredientIndices: [4] }),
			step(
				"Melt a little butter in a frying pan over a medium heat. Cook ladlefuls for 2 minutes a side.",
				{
					ingredientIndices: [5],
					equipment: ["Frying pan"],
					timers: [
						{ id: "side-1", label: "First side", durationMinutes: 2 },
						{ id: "side-2", label: "Second side", durationMinutes: 2 },
					],
				},
			),
			step("Stack and serve warm."),
		],
	})
	const rice = recipe({
		title: "Steamed rice",
		timesMade: 4,
		ingredients: [ing("Jasmine rice", 300, "g"), ing("Water", 450, "ml")],
		steps: [
			step("Rinse the rice until the water runs clear.", { ingredientIndices: [0] }),
			step("Simmer, covered, for 12 minutes.", { ingredientIndices: [1], timerMinutes: 12 }),
			step("Rest off the heat for 10 minutes."),
		],
	})
	const curry = recipe({
		title: "Chicken katsu curry",
		timesMade: 2,
		importReadiness: "cook_ready",
		ingredients: [ing("Chicken thighs", 4), ing("Panko", 80, "g"), ing("Curry sauce", 400, "ml")],
		steps: [
			step("Coat the chicken in panko.", { ingredientIndices: [0, 1] }),
			step("Fry until golden.", { timers: [{ id: "fry", label: "Chicken", durationMinutes: 8 }] }),
			step("Warm the curry sauce and pour it over.", { ingredientIndices: [2] }),
		],
	})
	const salmon = recipe({
		title: "Miso-glazed salmon",
		importReadiness: "needs_review",
		timesMade: 1,
		steps: [
			step("Roast for 12 minutes.", {
				timers: [{ id: "roast", label: "Salmon", durationMinutes: 12 }],
			}),
		],
	})
	const limeWater = recipe({
		title: "Cucumber, mint and lime water",
		servings: 1,
		steps: [step("Stir everything into a jug of cold water.")],
	})
	const ragu = recipe({
		title: "Beef ragù and pappardelle",
		timesMade: 30,
		steps: [step("Simmer.")],
	})

	const today = dayOf(now)
	const tonight = db.insert("mealSlots", {
		householdId,
		date: today,
		mealType: "dinner",
		status: "accepted",
		recipeId: pancakes,
		stableKey: `${today}:dinner`,
		dishes: [{ dishId: "dish_pancakes", recipeId: pancakes, status: "accepted" }],
	})
	const curryNight = db.insert("mealSlots", {
		householdId,
		date: today,
		mealType: "lunch",
		status: "accepted",
		stableKey: `${today}:lunch`,
		dishes: [
			{ dishId: "dish_rice", recipeId: rice, status: "accepted" },
			{ dishId: "dish_curry", recipeId: curry, status: "accepted" },
		],
	})
	db.insert("cookLogs", {
		householdId,
		recipeId: pancakes,
		eventType: "manual",
		occurrenceKey: "seed-pancakes",
		occurredAt: now - 14 * 86_400_000,
		note: "Kids asked for extra blueberries",
	})
	return {
		recipes: { pancakes, rice, curry, salmon, limeWater, ragu },
		slots: { tonight, curryNight },
		dishes: { pancakes: "dish_pancakes", rice: "dish_rice", curry: "dish_curry" },
		today,
	}
}

type Dish = { dishId: string; recipeId?: string; status?: string; feedback?: unknown }

const dishesOf = (slot: Record<string, unknown>) => (slot.dishes ?? []) as Dish[]

function dishIndex(dishes: Dish[], dishId: string | undefined, required: boolean): number | null {
	if (dishId === undefined) {
		if (dishes.length === 1) return 0
		if (required || dishes.length === 0)
			throw fakeDomainError("dish_required", "This meal has several dishes. Name the dish.")
		return null
	}
	const index = dishes.findIndex((d) => d.dishId === dishId)
	if (index < 0) throw fakeDomainError("not_found", "That dish is not in this meal.")
	return index
}

const slotOf = (ctx: FakeContext, slotId: string) => {
	const slot = ctx.db.get(slotId)
	if (!slot) throw fakeDomainError("not_found", "That meal is no longer on the plan.")
	return slot
}

interface StatusArgs {
	slotId: string
	action: "accept" | "skip" | "cook" | "uncook"
	dishId?: string
	requestId?: string
	changeRunId?: string
}

function setSlotStatus(ctx: FakeContext, args: StatusArgs) {
	const slot = slotOf(ctx, args.slotId)
	const dishes = dishesOf(slot)
	const index = dishIndex(dishes, args.dishId, false)
	const next = { accept: "accepted", skip: "skipped", cook: "cooked", uncook: "accepted" }[
		args.action
	]
	const updated = dishes.map((dish, i) =>
		index === null || i === index ? { ...dish, status: next } : dish,
	)
	ctx.db.patch(slot._id, {
		dishes: updated,
		status: updated.every((d) => d.status === "cooked") ? "cooked" : (slot.status as string),
		updatedAt: ctx.now(),
	})
	if (args.action === "cook" || args.action === "uncook")
		for (const [i, dish] of updated.entries()) {
			if ((index !== null && i !== index) || !dish.recipeId) continue
			const eventType = args.action === "cook" ? "cooked" : "uncooked"
			recordCookEvent(ctx, {
				recipeId: dish.recipeId,
				slotId: slot._id,
				eventType,
				occurrenceKey: `slot:${slot._id}:dish:${dish.dishId}:${eventType}:${args.requestId ?? ctx.now()}`,
			})
		}
	const runId = args.changeRunId ?? `change_${ctx.now()}`
	return {
		success: true,
		status: index === null ? next : updated[index]?.status,
		receipt: {
			outcome: "applied",
			affected: [slot._id],
			operationId: runId,
			recovery: { class: "reversible", undoHandle: runId },
		},
	}
}

interface FeedbackArgs {
	slotId: string
	dishId?: string
	sentiment: "up" | "down" | "none"
	note?: string
	requestId?: string
	changeRunId?: string
}

function saveCookFeedback(ctx: FakeContext, args: FeedbackArgs) {
	const slot = slotOf(ctx, args.slotId)
	const dishes = dishesOf(slot)
	const index = dishIndex(dishes, args.dishId, true) as number
	const dish = dishes[index] as Dish
	if (dish.status !== "cooked")
		throw fakeDomainError("conflict", "Meal slot must be cooked before feedback can be saved.")
	const note = args.note?.trim() || undefined
	ctx.db.patch(slot._id, {
		dishes: dishes.map((d, i) =>
			i === index ? { ...d, feedback: { sentiment: args.sentiment, note } } : d,
		),
	})
	if (dish.recipeId)
		recordCookEvent(ctx, {
			recipeId: dish.recipeId,
			slotId: slot._id,
			eventType: "feedback",
			occurrenceKey: `slot:${slot._id}:feedback:req:${args.requestId ?? ctx.now()}`,
			sentiment: args.sentiment,
			note,
		})
	const runId = args.changeRunId ?? `change_${ctx.now()}`
	return {
		success: true,
		receipt: {
			outcome: "applied",
			affected: [slot._id],
			operationId: runId,
			recovery: { class: "reversible", undoHandle: runId },
		},
	}
}

function listUpcomingCalendar(ctx: FakeContext, args: { from: string; to: string }) {
	const slots = ctx.db
		.all("mealSlots")
		.filter(
			(slot) => typeof slot.date === "string" && slot.date >= args.from && slot.date <= args.to,
		)
		.map((slot) => {
			const dishes = dishesOf(slot)
			const resolved = dishes.map((d) => ({
				...d,
				title: d.recipeId ? (ctx.db.get(d.recipeId)?.title as string | undefined) : undefined,
				status: d.status ?? slot.status,
			}))
			return dishes.length > 1 ? { ...slot, dishesResolved: resolved } : slot
		})
	return { householdId: "h", from: args.from, to: args.to, slots, count: slots.length }
}

/** The recipe and meal-slot functions Cook reads and writes, faked for Cook's tests and stories. */
export const cookFixtureHandlers: FakeHandlers = {
	"recipes:getById": (ctx: FakeContext, args: { id: string }) => {
		const doc = ctx.db.get(args.id)
		return doc && !doc.deletedAt ? doc : null
	},
	"mealSlots:listUpcomingCalendar": listUpcomingCalendar,
	"mealSlots:setSlotStatus": setSlotStatus,
	"mealSlots:saveCookFeedback": saveCookFeedback,
}
