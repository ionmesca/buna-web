// What the Library's URL holds (the route validates it): the tab, the view, the search, the filters, an
// open sheet, the import under review. Defaults (grid, no query, no filter) stay out of it.
import type { LibraryFilter } from "../browse"

export interface LibrarySearch {
	/** Yours, unless it says Collections. */
	tab?: "collections"
	view?: "grid" | "list"
	q?: string
	tags?: string[]
	cuisines?: string[]
	/** Time limits in minutes ("We have 30 minutes" is 30). */
	time?: number[]
	/** "We have all evening". */
	evening?: boolean
	food?: string
	sheet?: "import" | "collection"
	review?: string
}

/** The filter the URL describes. */
export const filterOf = (search: LibrarySearch): LibraryFilter => ({
	tags: search.tags ?? [],
	cuisines: search.cuisines ?? [],
	maxMinutes: search.time ?? [],
	evening: search.evening,
	food: search.food,
})

/** The URL fields for a filter (an empty list is no field at all). */
export const filterSearch = (filter: LibraryFilter): LibrarySearch => ({
	tags: filter.tags.length ? filter.tags : undefined,
	cuisines: filter.cuisines.length ? filter.cuisines : undefined,
	time: filter.maxMinutes.length ? filter.maxMinutes : undefined,
	evening: filter.evening,
	food: filter.food,
})

/** Drops defaults so the URL stays short. */
export const cleanSearch = (search: LibrarySearch): LibrarySearch =>
	Object.fromEntries(
		Object.entries(search).filter(
			([, v]) =>
				v !== undefined && v !== "" && v !== "grid" && !(Array.isArray(v) && v.length === 0),
		),
	)
