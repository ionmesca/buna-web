// What the Library's URL holds (the route validates it): the tab, the view, the search, the filters, an
// open sheet, the import under review. Defaults (grid, no query, no filter) stay out of it.
import type { LibraryFilter } from "../browse"
import { cuisineName, tagName } from "../cuisine-name"
import { FOODS } from "../foods"

export interface LibrarySearch {
	/** Yours, unless it says Collections. */
	tab?: "collections"
	view?: "grid" | "list"
	q?: string
	tags?: string[]
	cuisines?: string[]
	/** At most so many minutes. */
	time?: number[]
	/** An hour or more. */
	evening?: boolean
	food?: string[]
	sheet?: "import" | "collection"
	review?: string
}

const once = (values: string[] = []) => [...new Set(values)]

/** The filter the URL describes. */
export const filterOf = (search: LibrarySearch): LibraryFilter => ({
	tags: once(search.tags?.map(tagName)),
	cuisines: once(search.cuisines?.map(cuisineName)).filter(Boolean),
	// One time at a time: a long evening leaves out the short ones.
	maxMinutes: (!search.evening && search.time) || [],
	evening: search.evening,
	// A food an old or a mistyped link names and nobody knows narrows nothing.
	foods: once(search.food).filter((id) => FOODS.some((food) => food.id === id)),
})

/** The URL fields for a filter (an empty list is no field at all). */
export const filterSearch = (filter: LibraryFilter): LibrarySearch => ({
	tags: filter.tags.length ? filter.tags : undefined,
	cuisines: filter.cuisines.length ? filter.cuisines : undefined,
	time: filter.maxMinutes.length ? filter.maxMinutes : undefined,
	evening: filter.evening,
	food: filter.foods.length ? filter.foods : undefined,
})

/** Drops defaults so the URL stays short. */
export const cleanSearch = (search: LibrarySearch): LibrarySearch =>
	Object.fromEntries(
		Object.entries(search).filter(
			([, v]) =>
				v !== undefined && v !== "" && v !== "grid" && !(Array.isArray(v) && v.length === 0),
		),
	)
