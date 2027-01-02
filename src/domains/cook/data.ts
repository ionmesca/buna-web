// What Cook and Done read, live: the recipe (steps, timers, ingredients, readiness, cook count),
// the planned meal it belongs to (for a dinner of several dishes), and the household's last note.
// Loads with the Cook room, never up front.
import { api, type Id, type Loadable, querySpec, useBackend, useBackendQuery } from "@/backend"
import {
	type CookRecipe,
	cookLogsSchema,
	cookRecipeAnswer,
	upcomingCalendarSchema,
} from "@/backend/schemas/cook"
import { mealWindow, useSeenMeals } from "@/domains/plan"
import { recipeQuery } from "@/domains/recipe"
import {
	dishOver,
	localDay,
	type MealAddress,
	type MealQueue,
	mealQueue,
	type QueueSlot,
} from "./rules"

export type { CookRecipe }

/** The recipe to cook; ready with null when it is missing or not this household's. */
export function useCookRecipe(param: string): Loadable<CookRecipe | null> {
	const parse = (raw: unknown) => cookRecipeAnswer.parse(raw)
	// The very read the recipe page has open, so Cook starts from the recipe already on screen.
	const { ref, args } = recipeQuery(param)
	const open = useBackendQuery({ ref, args, parse })
	// That one knows only the household's own rows: a recipe kept from the shared catalog answers to
	// its id alone.
	const other = open.status === "ready" && !open.data && "id" in args
	const shared = useBackendQuery(
		other ? querySpec(api.recipes.getById, { id: args.id as Id<"recipes"> }, parse) : "skip",
	)
	return other ? shared : open
}

const calendar = (today: string) =>
	querySpec(
		api.mealSlots.listUpcomingCalendar,
		mealWindow(today),
		(raw) => upcomingCalendarSchema.parse(raw).slots,
	)

interface DishAt {
	recipeId: string
	slotId?: string
	dishId?: string
}

/** The dinners of the cooks that were put down. For each: `over` once its dish is cooked or skipped, here or
 *  by someone else, and the dish that would be `next`. Nothing while that is not known. */
export function useDinners(cooks: readonly DishAt[]) {
	const { clock } = useBackend()
	const planned = cooks.some(({ slotId }) => slotId)
	const loaded = useBackendQuery(planned ? calendar(localDay(clock.now())) : "skip")
	const slots = loaded.status === "ready" ? loaded.data : undefined
	return ({ recipeId, slotId, dishId }: DishAt) => {
		const slot = slotId ? slots?.find(({ _id }) => _id === slotId) : undefined
		return { over: dishOver(slot, recipeId, dishId), next: mealQueue(slot, recipeId, dishId)?.next }
	}
}

/** A meal as the Plan showed it, when that was with all of its dishes. */
function useSeenSlot(slotId: string | undefined): QueueSlot | undefined {
	const dishes = useSeenMeals().filter((dish) => dish.slotId === slotId)
	const [first] = dishes
	if (!first || first.dishCount !== dishes.length) return undefined
	return {
		status: first.status,
		dishes: dishes.map(({ imageUrl, totalMinutes, ...dish }) => ({
			...dish,
			recipe: { imageUrl, times: { total: totalMinutes } },
		})),
	}
}

/**
 * The dinner a planned cook belongs to (its dishes, which one is on screen, what is next), or
 * undefined for a Library cook, a single dish, or a meal outside the days Plan reads.
 */
export function useMealQueue(
	recipeId: string | undefined,
	meal: MealAddress | undefined,
): Loadable<MealQueue | undefined> {
	const { clock } = useBackend()
	const today = localDay(clock.now())
	// The query parses only the calendar: the shared hook keeps one parse per arguments, and the
	// arguments stay the same when the next dish of the dinner opens. The queue is worked out from
	// the dish on screen at every render.
	const loaded = useBackendQuery(meal && recipeId ? calendar(today) : "skip")
	const seen = useSeenSlot(meal?.slotId)
	if (!meal || !recipeId) return { status: "ready", data: undefined, reconnecting: false }
	// Opened from the Plan, Cook does not wait for what the Plan had on screen.
	if (loaded.status === "loading" && seen)
		return { status: "ready", data: mealQueue(seen, recipeId, meal.dishId), reconnecting: false }
	if (loaded.status !== "ready") return loaded
	const slot = loaded.data.find((s) => s._id === meal.slotId)
	return { ...loaded, data: mealQueue(slot, recipeId, meal.dishId) }
}

/** The newest note the household left on this recipe ("From last time", "Last time: …"). */
export function useLastNote(recipeId: string | undefined): Loadable<string | undefined> {
	return useBackendQuery(
		recipeId
			? querySpec(api.cookLogs.listCookLogs, { recipeId: recipeId as Id<"recipes"> }, (raw) =>
					cookLogsSchema
						.parse(raw)
						.events.map((event) => event.note?.trim())
						.find((note) => !!note),
				)
			: "skip",
	)
}
