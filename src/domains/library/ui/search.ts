// What the Library's URL holds (the route validates it): the view, the search, the filters, an
// open sheet, the import under review. Defaults (grid, no query, no filter) stay out of it.
import type { LibraryFilter } from "../browse"

export interface LibrarySearch {
	view?: "grid" | "list"
	q?: string
	tags?: string[]
	cuisines?: string[]
	/** Time limits in minutes ("Under 30 min" is 30). */
	time?: number[]
	sheet?: "import" | "collection"
	review?: string
}

/** The filter the URL describes. */
export const filterOf = (search: LibrarySearch): LibraryFilter => ({
	tags: search.tags ?? [],
	cuisines: search.cuisines ?? [],
	maxMinutes: search.time ?? [],
})

/** The URL fields for a filter (an empty list is no field at all). */
export const filterSearch = (filter: LibraryFilter): LibrarySearch => ({
	tags: filter.tags.length ? filter.tags : undefined,
	cuisines: filter.cuisines.length ? filter.cuisines : undefined,
	time: filter.maxMinutes.length ? filter.maxMinutes : undefined,
})

/** Drops defaults so the URL stays short. */
export const cleanSearch = (search: LibrarySearch): LibrarySearch =>
	Object.fromEntries(
		Object.entries(search).filter(
			([, v]) =>
				v !== undefined && v !== "" && v !== "grid" && !(Array.isArray(v) && v.length === 0),
		),
	)
