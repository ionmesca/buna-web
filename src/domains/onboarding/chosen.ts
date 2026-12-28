// The dishes that are ticked: what the agent already planned, until the person touches one, and never one
// that somebody can't eat unless it was tapped with that in sight.
import type { BoardDish } from "./data"

export interface Ticks {
	chosen: readonly string[] | null
	/** Who can't eat which of them, as it stood there when they were tapped all the same. */
	anyway: readonly string[]
}

type Dish = Pick<BoardDish, "key" | "plannedBy" | "clashes">

const clashesOf = ({ key, clashes }: Dish) =>
	clashes.map(({ person, allergy }) => [key, person ?? "", allergy].join("|"))

export function chosenOf({ chosen, anyway }: Ticks, dishes: readonly Dish[]): string[] {
	const planned = dishes.filter((dish) => dish.plannedBy).map((dish) => dish.key)
	const isFine = (dish: Dish) => clashesOf(dish).every((clash) => anyway.includes(clash))
	return (chosen ?? planned).filter((key) =>
		dishes.some((dish) => dish.key === key && isFine(dish)),
	)
}

/** The ticks after `keys` were left on, each with what stands under it now. */
export const ticked = (dishes: readonly Dish[], keys: readonly string[]) => ({
	chosen: [...keys],
	anyway: dishes.filter(({ key }) => keys.includes(key)).flatMap(clashesOf),
})

/** What the agent planned and is not ticked: Buna leaves it out of what it suggests, too. */
export const turnedDown = (ticks: Ticks, dishes: readonly Dish[]): string[] => {
	const chosen = chosenOf(ticks, dishes)
	return dishes.filter((dish) => dish.plannedBy && !chosen.includes(dish.key)).map(({ key }) => key)
}
