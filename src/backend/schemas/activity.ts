// Edge parse for Activity (activityEvents.ts `list`), apart from the Library's own reads: only its page
// loads it. Loose, as they are.
import { z } from "zod/mini"

const optionalString = z.nullish(z.string())

const eventDishSchema = z.looseObject({
	recipeId: optionalString,
	title: z.string(),
	imageUrl: optionalString,
	thumbUrl: optionalString,
})

/** One `activityEvents:list` event: who did what to which dishes or things. */
export const activityEventSchema = z.looseObject({
	id: z.string(),
	at: z.number(),
	who: z.looseObject({
		kind: z.enum(["member", "someone", "buna", "app"]),
		name: optionalString,
		userId: optionalString,
		provenHost: optionalString,
		onThisComputer: z.nullish(z.boolean()),
	}),
	what: z.enum([
		"planned",
		"swapped",
		"moved",
		"cleared",
		"confirmed",
		"skipped",
		"cooked",
		"loved",
		"saved",
		"edited",
		"deletedRecipe",
		"filed",
		"createdCollection",
		"deletedCollection",
		"listed",
		"unlisted",
		"ticked",
		"stocked",
		"unstocked",
		"setUpKitchen",
		"changedHousehold",
	]),
	count: z.number(),
	dishes: z.array(eventDishSchema),
	names: z.array(z.string()),
	collection: optionalString,
	mealType: optionalString,
	date: optionalString,
	was: optionalString,
	reason: optionalString,
	undo: z.nullish(z.looseObject({ runId: z.string(), state: z.enum(["can", "done"]) })),
})

/** A page of events; they are checked one by one, so a kind this app doesn't know costs only itself. */
export const activityPageSchema = z.looseObject({
	items: z.array(z.unknown()),
	hasMore: z.nullish(z.boolean()),
	cursor: optionalString,
})
