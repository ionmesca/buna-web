// What the bag beside the list holds, and the dishes the list is for (pure). The bag has seven places: a
// thing keeps its place while it is in there, whatever else is ticked or taken back, and once all are
// taken the newest stands where the oldest did.
import type { Grocery } from "./rules"

/** How many things look out of the bag. */
export const PLACES = 7

/** A thing by itself, without a ground of its own: what Buna drew (heybuna.com), and the demo's larder. */
const CUT_OUT = /\/(?:catalog\/art\/food|food-squares|larder)\/[^/]+\.webp/

/** Whether this picture can stand in the bag or on the shelf. A photo on a white square cannot. */
export const isCutOut = (imageUrl: string | undefined): imageUrl is string =>
	imageUrl !== undefined && CUT_OUT.test(imageUrl)

export interface BagState {
	/** Everything in the bag that can be seen, in the order it came. */
	arrived: readonly string[]
	/** Who stands where; a place can be empty. */
	places: readonly (string | undefined)[]
}

export const EMPTY_BAG: BagState = { arrived: [], places: [] }

/** The bag once it holds `ids`: the same one when nothing changed. */
export function fillBag(bag: BagState, ids: readonly string[]): BagState {
	const wanted = new Set(ids)
	const stay = bag.arrived.filter((id) => wanted.has(id))
	const known = new Set(stay)
	const come = ids.filter((id) => !known.has(id))
	if (!come.length && stay.length === bag.arrived.length) return bag
	const arrived = [...stay, ...come]
	const seen = arrived.slice(-PLACES)
	const places = Array.from({ length: PLACES }, (_, at) => {
		const id = bag.places[at]
		return id !== undefined && seen.includes(id) ? id : undefined
	})
	for (const id of seen) if (!places.includes(id)) places[places.indexOf(undefined)] = id
	return { arrived, places }
}

export interface BagDish {
	/** The recipe; a household without the ledger has only the dish's name. */
	id: string
	title: string
	total: number
	left: number
	/** Up to three of its things that can stand by themselves: its picture while its own is not known. */
	foods: readonly string[]
}

const FOODS = 3

/** The dishes a line is for, each once. */
export function dishesOf(line: Grocery): Array<{ id: string; title: string }> {
	const dishes = line.sources
		? line.sources.flatMap(({ origin }) =>
				origin.kind === "recipe" ? [{ id: origin.id, title: origin.title }] : [],
			)
		: line.meals.map((title) => ({ id: title, title }))
	return dishes.filter((dish, at) => dishes.findIndex(({ id }) => id === dish.id) === at)
}

/** Every dish on the list with what is left to buy for it, in the list's own order. */
export function bagDishes(lines: readonly Grocery[]): BagDish[] {
	const dishes = new Map<string, BagDish>()
	for (const line of lines)
		for (const { id, title } of dishesOf(line)) {
			const dish = dishes.get(id) ?? { id, title, total: 0, left: 0, foods: [] }
			const stands = isCutOut(line.imageUrl) && dish.foods.length < FOODS
			dishes.set(id, {
				...dish,
				total: dish.total + 1,
				left: dish.left + (line.checked ? 0 : 1),
				foods: stands ? [...dish.foods, line.imageUrl ?? ""] : dish.foods,
			})
		}
	return [...dishes.values()]
}
