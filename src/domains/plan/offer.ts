// The dinners the Plan offers for an open evening (pure): the household's own first, what it cooks again
// and what it has saved and never cooked in turn, then Buna's until there are enough to choose from.
import { addDays, type Day, dayOf } from "@/lib/days"
import { isDinner } from "@/lib/dinner"
import { catalogCutout, type DishPictures } from "./pictures"
import type { PlanMeal } from "./rows"

export interface OfferedDish extends DishPictures {
	key: string
	title: string
	minutes?: number
	/** The household said so after cooking it. */
	loved?: boolean
	/** One of the household's own recipes; otherwise one of Buna's, by its `key`. */
	recipeId?: string
}

export interface OwnRecipe {
	_id: string
	title: string
	/** The whole photo; `imageUrl` is the small one, or drawn. */
	photoUrl?: string
	imageUrl?: string
	cutoutUrl?: string
	drawn?: boolean
	times?: { total?: number | undefined } | undefined
	timesMade?: number
	lastMadeAt?: number
	tags?: string[]
}

export interface BunasDish {
	key: string
	title: string
	minutes: number | null
	cutoutUrl: string | null
	imageUrl: string | null
	/** The agent that brought it: it has an evening of its own. */
	plannedBy?: unknown
	clashes: readonly unknown[]
}

export const ENOUGH_DISHES = 8

/** Eaten this lately, a dinner is not offered again. */
const RESTS_DAYS = 5

export const sameDish = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** One of each in turn, then the rest of the longer. */
function inTurn<T>(a: readonly T[], b: readonly T[]): T[] {
	const longer = Math.max(a.length, b.length)
	return Array.from({ length: longer }, (_, i) => [a[i], b[i]])
		.flat()
		.filter((each): each is T => each !== undefined)
}

export interface Plate {
	today: Day
	/** What is on the plan from today on. */
	ahead: readonly PlanMeal[]
	/** What History has. */
	past: readonly PlanMeal[]
}

/** The household's own dinners, best first. None that is planned, was just eaten or was not liked. */
export function ownDinners(
	recipes: readonly OwnRecipe[],
	{ today, ahead, past }: Plate,
): OfferedDish[] {
	const since = addDays(today, -RESTS_DAYS)
	const disliked = past.filter((meal) => meal.sentiment === "down")
	const loved = new Set(past.flatMap((meal) => (meal.sentiment === "up" ? [meal.recipeId] : [])))
	const eaten = past.filter((meal) => meal.date > since && meal.status !== "skipped")
	const out = new Set([...ahead, ...disliked, ...eaten].map((meal) => meal.recipeId))
	const isFree = (recipe: OwnRecipe) =>
		!out.has(recipe._id) &&
		Boolean(recipe.photoUrl || recipe.imageUrl) &&
		!(recipe.lastMadeAt !== undefined && dayOf(recipe.lastMadeAt) > since) &&
		isDinner(recipe)
	const free = recipes.filter(isFree)
	const isCooked = ({ timesMade, lastMadeAt }: OwnRecipe) => Boolean(timesMade || lastMadeAt)
	const again = free
		.filter(isCooked)
		.sort(
			(a, b) =>
				Number(loved.has(b._id)) - Number(loved.has(a._id)) ||
				(b.timesMade ?? 0) - (a.timesMade ?? 0),
		)
	// The newest first, as the library has them: one that was just added is the first of all.
	const fresh = free.filter((recipe) => !isCooked(recipe))
	// What only has a picture of its ingredients tempts nobody: after the others.
	const byPicture = inTurn(fresh, again).sort(
		(a, b) => Number(a.drawn ?? false) - Number(b.drawn ?? false),
	)
	return byPicture.map((recipe) => ({
		key: recipe._id,
		recipeId: recipe._id,
		title: recipe.title,
		minutes: recipe.times?.total,
		loved: loved.has(recipe._id),
		imageUrl: recipe.photoUrl ?? recipe.imageUrl,
		cutoutUrl: recipe.cutoutUrl ?? catalogCutout(recipe.photoUrl),
		drawn: recipe.drawn,
	}))
}

/** Buna's own that the household doesn't have yet. One somebody can't eat is never offered. */
const bunasDinners = (dishes: readonly BunasDish[], recipes: readonly OwnRecipe[]): OfferedDish[] =>
	dishes
		.filter(
			(dish) =>
				!dish.plannedBy &&
				dish.clashes.length === 0 &&
				Boolean(dish.cutoutUrl || dish.imageUrl) &&
				!recipes.some(({ title }) => sameDish(title, dish.title)),
		)
		.map((dish) => ({
			key: dish.key,
			title: dish.title,
			minutes: dish.minutes ?? undefined,
			cutoutUrl: dish.cutoutUrl ?? undefined,
			imageUrl: dish.imageUrl ?? undefined,
		}))

export function offerOf(
	own: readonly OfferedDish[],
	bunas: readonly BunasDish[],
	recipes: readonly OwnRecipe[],
): OfferedDish[] {
	// An agent brought it, and somebody can't eat it. The Plan says so of any other once it is on there.
	const clashing = bunas.filter((dish) => dish.clashes.length > 0)
	const fine = own.filter(({ title }) => !clashing.some((dish) => sameDish(dish.title, title)))
	return [...fine, ...bunasDinners(bunas, recipes)].slice(0, ENOUGH_DISHES)
}
