// The dinners ahead, as Chat needs them: what it opens on, and the pictures of what it planned. A receipt
// names its dish and seldom what it looks like.
import { api, type Loadable, querySpec, remembered, useBackendQuery } from "@/backend"
import { type UpcomingCalendar, upcomingCalendarSchema } from "@/backend/schemas/plan"
import type { RoundPicture } from "@/design-system/components/RoundDish"
import type { Day } from "@/lib/days"

export interface Dish {
	title: string
	date: Day
	mealType: string
	status: string
	slotId: string
	dishId?: string
	/** `large`: the dish by itself, for a page that opens with it. */
	picture: RoundPicture & { large?: string }
}

/** Every dish of every meal, in the plan's order. Spare ones on no evening are left out. */
export function dishesIn({ slots }: UpcomingCalendar): Dish[] {
	return slots.flatMap((slot) => {
		if (!slot.date || slot.role === "reserve") return []
		const { _id: slotId, date, mealType = "dinner" } = slot
		const several = (slot.dishesResolved ?? []).flatMap((dish) => dish ?? [])
		return (several.length ? several : [slot]).flatMap((one) => {
			const { recipe } = one
			const title = recipe?.title ?? one.title
			if (!title) return []
			return {
				title,
				date,
				mealType,
				status: one.status ?? slot.status ?? "accepted",
				slotId,
				...("dishId" in one && typeof one.dishId === "string" ? { dishId: one.dishId } : {}),
				picture: {
					large: recipe?.cutoutUrl,
					cutoutUrl: recipe?.cutoutThumbUrl ?? recipe?.cutoutUrl,
					imageUrl: recipe?.imageUrl,
					drawn: recipe?.drawn,
				},
			}
		})
	})
}

/** As far ahead as Shopping reads, so both find it read. */
const DAYS = 21

const spec = remembered(
	querySpec(api.mealSlots.listUpcomingCalendar, { days: DAYS }, (raw) =>
		dishesIn(upcomingCalendarSchema.parse(raw)),
	),
)

export const useDishes = (): Loadable<Dish[]> => useBackendQuery(spec)
