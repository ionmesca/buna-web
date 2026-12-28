// A dinner that is planned already, and what somebody turned out not to eat: the dish says so on the Plan
// (`allergyClashes`), and stops saying so when the food is fine after all. For the fake `kitchen:*`.
import type { FakeDoc } from "../db"
import type { FakeContext } from "../live-queries"
import { foodOfRule, hasAny, singular } from "./food-families"
import { change, type Dish, dishesOf, live } from "./plan-writes"

type Clash = NonNullable<Dish["allergyClashes"]>[number]

/** A recipe's ingredients as they are written, after its title. */
export const linesOf = (recipe: FakeDoc): string[] => [
	String(recipe.title),
	...((recipe.ingredients as Array<{ raw?: string; name?: string }> | undefined) ?? []).map(
		(item) => item.raw ?? item.name ?? "",
	),
]

/** What of `foods` is in the recipe, and where. */
export function clashesIn(recipe: FakeDoc, person: string, foods: readonly string[]): Clash[] {
	const [title = "", ...lines] = linesOf(recipe)
	return foods.flatMap((food) => {
		const ingredient = [...lines, title].find((line) => hasAny(line, [foodOfRule(food)]))
		return ingredient ? [{ person, allergy: food.toLowerCase(), ingredient }] : []
	})
}

const DAY = 86_400_000

/** One person's foods changed from `before` to `after`: every dinner still to come is looked at again. */
export function noteClashes(
	ctx: FakeContext,
	runId: string,
	person: string,
	before: readonly string[],
	after: readonly string[],
) {
	const added = after.filter((food) => !before.includes(food))
	const gone = before.filter((food) => !after.includes(food)).map(singular)
	if (added.length + gone.length === 0) return
	const yesterday = new Date(ctx.now() - DAY).toISOString().slice(0, 10)
	for (const slot of live(ctx)) {
		if (String(slot.date) < yesterday || slot.status === "cooked") continue
		const dishes = dishesOf(slot).map((dish) => {
			const recipe = dish.recipeId ? ctx.db.get(dish.recipeId) : null
			const had = dish.allergyClashes ?? []
			const kept = had.filter(
				(clash) => clash.person !== person || !gone.includes(singular(clash.allergy)),
			)
			const found = recipe ? clashesIn(recipe, person, added) : []
			if (found.length === 0 && kept.length === had.length) return dish
			return { ...dish, allergyClashes: [...kept, ...found] }
		})
		if (dishes.some((dish, index) => dish !== dishesOf(slot)[index]))
			change(ctx, runId, slot, { dishes })
	}
}
