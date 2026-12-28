// The dishes that are ticked: what the agent already planned, until the person touches one, and never one
// that somebody can't eat unless it was tapped with that in sight.
import type { BoardDish } from "./data"

export interface Ticks {
	chosen: readonly string[] | null
	/** Tapped although somebody can't eat them. */
	anyway: readonly string[]
}

type Dish = Pick<BoardDish, "key" | "plannedBy" | "clashes">

export function chosenOf({ chosen, anyway }: Ticks, dishes: readonly Dish[]): string[] {
	const dishOf = (key: string) => dishes.find((dish) => dish.key === key)
	const planned = dishes.filter((dish) => dish.plannedBy).map((dish) => dish.key)
	return (chosen ?? planned).filter((key) => {
		const dish = dishOf(key)
		return dish && (dish.clashes.length === 0 || anyway.includes(key))
	})
}

/** The ticks after `keys` were left on. */
export function ticked(before: Ticks, dishes: readonly Dish[], keys: readonly string[]) {
	const had = chosenOf(before, dishes)
	const on = keys.filter((key) => !had.includes(key))
	const anyway = [...before.anyway.filter((key) => keys.includes(key)), ...on]
	return {
		chosen: [...keys],
		anyway: anyway.filter((key) => dishes.find((dish) => dish.key === key)?.clashes.length),
	}
}

/** What the agent planned and is not ticked: Buna leaves it out of what it suggests, too. */
export const turnedDown = (ticks: Ticks, dishes: readonly Dish[]): string[] => {
	const chosen = chosenOf(ticks, dishes)
	return dishes.filter((dish) => dish.plannedBy && !chosen.includes(dish.key)).map(({ key }) => key)
}
