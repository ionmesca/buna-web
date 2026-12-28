// The pictures of the dishes the list is for. A line names its recipe, not what it looks like, so they
// come from the planned meals. Never load-bearing: a dish without one is still a ring with its count.
import { useMemo } from "react"
import { api, querySpec, remembered, useBackendQuery } from "@/backend"
import { type UpcomingCalendar, upcomingCalendarSchema } from "@/backend/schemas/plan"

export interface DishPicture {
	/** The dish by itself. */
	cutoutUrl?: string
	/** Its photo, or what is drawn of a recipe without one (`drawn`). */
	imageUrl?: string
	drawn?: boolean
}

/** The list reaches no further ahead. */
const DAYS = 21

export function picturesIn({ slots }: UpcomingCalendar): Map<string, DishPicture> {
	const pictures = new Map<string, DishPicture>()
	for (const slot of slots)
		for (const recipe of [
			slot.recipe,
			...(slot.dishesResolved ?? []).map((dish) => dish?.recipe),
		]) {
			if (!recipe) continue
			const picture = {
				cutoutUrl: recipe.cutoutThumbUrl ?? recipe.cutoutUrl,
				imageUrl: recipe.imageUrl,
				drawn: recipe.drawn,
			}
			// By id, and by name for a household whose lines carry only that.
			for (const key of [recipe._id, recipe.title]) if (key) pictures.set(key, picture)
		}
	return pictures
}

const spec = remembered(
	querySpec(api.mealSlots.listUpcomingCalendar, { days: DAYS }, (raw) =>
		picturesIn(upcomingCalendarSchema.parse(raw)),
	),
)

export function useDishPictures(): ReadonlyMap<string, DishPicture> {
	const read = useBackendQuery(spec)
	const pictures = read.status === "ready" ? read.data : undefined
	return useMemo(() => pictures ?? new Map(), [pictures])
}
