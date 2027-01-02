// The Library's filter as groups of choices: Time, Main ingredient, Cuisine and Tags, only what some recipe
// answers to and what is chosen. The funnel's sheet and the chips over the recipes both read them.
import type { FilterGroup } from "@/design-system/components/FilterDrawer"
import { formatDuration } from "@/lib/duration"
import type { Facets, LibraryFilter } from "../browse"
import { FOODS } from "../foods"

type Kind = "time" | "food" | "cuisine" | "tag"
export type FilterId = `${Kind}:${string}`

const LONG: FilterId = "time:long"

const wordOf = (id: FilterId) => id.slice(id.indexOf(":") + 1)
const idsOf = (kind: Kind, values: readonly (string | number)[]) =>
	values.map((value): FilterId => `${kind}:${value}`)

export function labelOf(id: FilterId): string {
	const value = wordOf(id)
	if (id === LONG) return "An hour or more"
	if (id.startsWith("time:")) return `${formatDuration(Number(value))} or less`
	if (id.startsWith("food:")) return FOODS.find((food) => food.id === value)?.label ?? value
	return value
}

/** What is chosen, in the order of the groups. One time: of an old link's several the longest counts. */
export function chosen({ maxMinutes, evening, foods, cuisines, tags }: LibraryFilter): FilterId[] {
	const time = maxMinutes.length ? idsOf("time", [Math.max(...maxMinutes)]) : []
	return [
		...(evening ? [LONG] : time),
		...idsOf("food", foods),
		...idsOf("cuisine", cuisines),
		...idsOf("tag", tags),
	]
}

/** Puts a choice on, or takes it off. Of the times one is on at a time. */
export function toggled(filter: LibraryFilter, id: FilterId): LibraryFilter {
	const on = chosen(filter).includes(id)
	const value = wordOf(id)
	const step = (values: string[]) =>
		on ? values.filter((each) => each !== value) : [...values, value]
	if (id.startsWith("food:")) return { ...filter, foods: step(filter.foods) }
	if (id.startsWith("cuisine:")) return { ...filter, cuisines: step(filter.cuisines) }
	if (id.startsWith("tag:")) return { ...filter, tags: step(filter.tags) }
	return {
		...filter,
		maxMinutes: on || id === LONG ? [] : [Number(value)],
		evening: !on && id === LONG ? true : undefined,
	}
}

/** @param offered everything chosen since the page opened (`useOffered`). */
export function filterGroups(
	facets: Facets,
	offered: readonly FilterId[],
): FilterGroup<FilterId>[] {
	const group = (title: string, kind: Kind, held: FilterId[]) => ({
		title,
		chips: true,
		options: [...new Set([...held, ...offered.filter((id) => id.startsWith(`${kind}:`))])].map(
			(id) => ({ id, label: labelOf(id) }),
		),
	})
	return [
		group("Time", "time", [...idsOf("time", facets.maxMinutes), ...(facets.evening ? [LONG] : [])]),
		group(
			"Main ingredient",
			"food",
			idsOf(
				"food",
				facets.foods.map(({ id }) => id),
			),
		),
		group("Cuisine", "cuisine", idsOf("cuisine", facets.cuisines)),
		group("Tags", "tag", idsOf("tag", facets.tags)),
	].filter(({ options }) => options.length > 0)
}
