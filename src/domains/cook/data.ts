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
import { recipeQuery } from "@/domains/recipe"
import { addDays, localDay, type MealAddress, type MealQueue, mealQueue } from "./rules"

export type { CookRecipe }

/** The recipe to cook; ready with null when it is missing or not this household's. */
export function useCookRecipe(param: string): Loadable<CookRecipe | null> {
	const spec = recipeQuery(param)
	return useBackendQuery({
		...spec,
		// Cook excludes archived recipes even though Read can still show them.
		args: "id" in spec.args ? { id: spec.args.id } : spec.args,
		parse: (raw) => cookRecipeAnswer.parse(raw),
	})
}

/** How far around today Cook looks for the meal it was opened from. */
const MEAL_WINDOW_DAYS = 14

/**
 * The dinner a planned cook belongs to (its dishes, which one is on screen, what is next), or
 * undefined for a Library cook, a single dish, or a meal outside two weeks either side of today.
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
	const spec =
		meal && recipeId
			? querySpec(
					api.mealSlots.listUpcomingCalendar,
					{ from: addDays(today, -MEAL_WINDOW_DAYS), to: addDays(today, MEAL_WINDOW_DAYS) },
					(raw) => upcomingCalendarSchema.parse(raw).slots,
				)
			: "skip"
	const loaded = useBackendQuery(spec)
	if (!meal || !recipeId) return { status: "ready", data: undefined, reconnecting: false }
	if (loaded.status !== "ready") return loaded
	const slot = loaded.data.find((s) => s._id === meal.slotId)
	return { ...loaded, data: mealQueue(slot, recipeId, meal.dishId) }
}

/** The newest note the household left on this recipe ("From last time", "Last time: …"). */
export function useLastNote(recipeId: string | undefined): Loadable<string | undefined> {
	return useBackendQuery(
		recipeId
			? querySpec(
					api.cookLogs.listCookLogs,
					{ recipeId: recipeId as Id<"recipes">, limit: 30 },
					(raw) =>
						cookLogsSchema
							.parse(raw)
							.events.map((event) => event.note?.trim())
							.find((note) => !!note),
				)
			: "skip",
	)
}
