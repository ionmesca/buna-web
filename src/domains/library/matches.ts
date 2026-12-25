// What the command palette (⌘K) finds in the Library, live, over every page of it. The
// palette asks once something is typed, so opening it alone reads nothing.
import { useMemo } from "react"
import { libraryMatches } from "./browse"
import { useCollections, useLibrary } from "./data"

export function useLibraryMatches(query: string) {
	const library = useLibrary()
	const collections = useCollections()
	const recipes = library.status === "ready" ? library.items : undefined
	const named = collections.status === "ready" ? collections.data : undefined
	const found = useMemo(
		() => libraryMatches(recipes ?? [], named ?? [], query),
		[recipes, named, query],
	)
	return {
		...found,
		/** Still reading: an empty answer is not "No matches" yet. */
		loading: library.status === "loading" || (library.status === "ready" && library.hasMore),
	}
}
