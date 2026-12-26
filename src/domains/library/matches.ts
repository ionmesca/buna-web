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
		/** Everything was read: only then does an empty answer mean "No matches". */
		complete: library.status === "ready" && !library.hasMore && collections.status === "ready",
		/** Set when some of it could not be read, so an answer may be missing. */
		unread:
			library.status === "error"
				? ("all" as const)
				: library.status === "ready" && library.moreError
					? ("rest" as const)
					: undefined,
	}
}
