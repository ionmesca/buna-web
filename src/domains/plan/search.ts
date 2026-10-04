// The Plan's URL state (ADR 0006, plan URL contract): `/plan?tab=history&view=grid&filter=
// slot:dinner,status:suggested&meal=<slotId>[:<dishId>]` and the add-meal task sheet
// `?sheet=add-meal&date=&slot=&recipe=` (with a recipe, it is chosen and the sheet asks only when).
// `read=<slotId>[:<dishId>]` is the meal whose recipe reads beside the list on desktop (S6's Read
// pane), `servings` that pane's serves stepper. Defaults are absent; anything unreadable is dropped,
// never an error.
import { z } from "zod"

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const planSearchSchema = z.object({
	tab: z.enum(["upcoming", "history"]).optional().catch(undefined),
	view: z.enum(["list", "grid"]).optional().catch(undefined),
	filter: z.string().max(200).optional().catch(undefined),
	meal: z.string().max(80).optional().catch(undefined),
	read: z.string().max(80).optional().catch(undefined),
	servings: z.coerce.number().int().min(1).max(20).optional().catch(undefined),
	sheet: z.enum(["add-meal"]).optional().catch(undefined),
	date: day.optional().catch(undefined),
	slot: z.enum(["breakfast", "lunch", "dinner", "snack"]).optional().catch(undefined),
	recipe: z.string().min(1).max(80).optional().catch(undefined),
})

export type PlanSearch = z.output<typeof planSearchSchema>

/** A change to the search: a key set to undefined is removed. */
export type PlanSearchPatch = Partial<Record<keyof PlanSearch, string | undefined>>
