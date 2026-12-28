// The Plan's URL state (ADR 0006, plan URL contract): `/plan?tab=history&view=calendar&filter=
// slot:dinner,status:suggested&meal=<slotId>[:<dishId>]` and the add-meal task sheet
// `?sheet=add-meal&date=&slot=&recipe=` (with a recipe, it is chosen and the sheet asks only when).
// `read=<slotId>[:<dishId>]` is the meal whose recipe reads beside the list on desktop (S6's Read
// pane), `servings` that pane's serves stepper. Defaults are absent; anything unreadable is dropped,
// never an error.
import { z } from "zod/mini"

const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))

/** The calendar took the grid's place: an old link to the grid opens it. */
const calendar = z.pipe(
	z.enum(["calendar", "grid"]),
	z.transform(() => "calendar" as const),
)

export const planSearchSchema = z.object({
	tab: z.catch(z.optional(z.enum(["upcoming", "history"])), undefined),
	view: z.catch(z.optional(calendar), undefined),
	filter: z.catch(z.optional(z.string().check(z.maxLength(200))), undefined),
	meal: z.catch(z.optional(z.string().check(z.maxLength(80))), undefined),
	read: z.catch(z.optional(z.string().check(z.maxLength(80))), undefined),
	// The recipe a link to `read`'s meal names: shown alone once the meal is gone or holds another.
	of: z.catch(z.optional(z.string().check(z.minLength(1), z.maxLength(120))), undefined),
	servings: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1), z.lte(20))), undefined),
	sheet: z.catch(z.optional(z.enum(["add-meal"])), undefined),
	date: z.catch(z.optional(day), undefined),
	slot: z.catch(z.optional(z.enum(["breakfast", "lunch", "dinner", "snack"])), undefined),
	recipe: z.catch(z.optional(z.string().check(z.minLength(1), z.maxLength(80))), undefined),
})

export type PlanSearch = z.output<typeof planSearchSchema>

/** A change to the search: a key set to undefined is removed. */
export type PlanSearchPatch = Partial<Record<keyof PlanSearch, string | undefined>>

/** Where in the Plan someone is: one of the two lists, or the calendar over them. */
export type PlanPlace = "upcoming" | "history" | "calendar"

export const placeOf = ({ tab, view }: PlanSearch): PlanPlace => view ?? tab ?? "upcoming"

/** The calendar keeps the list it was opened over, so the same button leads back to it. */
export const toggleCalendar = ({ view }: PlanSearch): PlanSearchPatch => ({
	view: view ? undefined : "calendar",
})

export const toList = (tab: "upcoming" | "history"): PlanSearchPatch => ({
	tab: tab === "upcoming" ? undefined : tab,
	view: undefined,
})
