// The cookie of the Library's toolbar: when it is there, which dish it holds, and what gives way to it.
import { useState } from "react"
import { ROOM_TO_CHOOSE } from "../tonight"
import type { LibraryRecipe } from "../types"
import { type Card, useSurprise } from "./SurpriseMe"
import type { LibrarySearch } from "./search"

interface Place {
	search: LibrarySearch
	onSearch(patch: LibrarySearch): void
	/** The shell's card beside the page, where there is room for one. */
	Card?: Card
	/** While a recipe reads over that card: the cookie takes its place. */
	onReadClose?(): void
}

export function useCookie(
	{ search, onSearch, Card, onReadClose }: Place,
	recipes: LibraryRecipe[],
	/** Those the search and the filter leave: it picks from them. */
	visible: LibraryRecipe[],
) {
	const live = recipes.filter((recipe) => !recipe.archived)
	const { dish, next, close } = useSurprise(live, visible)
	const adding = search.sheet === "import"
	// The card beside the page holds one thing, the last one asked for: Add a recipe puts the cookie away as
	// it opens. Pressed while that is open, the cookie waits for the address to follow.
	const gone = adding || search.tab !== undefined
	const [wasGone, setWasGone] = useState(gone)
	if (gone !== wasGone) {
		setWasGone(gone)
		if (gone) close()
	}
	const onPress = () => {
		if (adding) onSearch({ sheet: undefined })
		onReadClose?.()
		next?.()
	}
	return {
		button:
			live.length >= ROOM_TO_CHOOSE
				? { onPress, open: dish !== undefined, disabled: visible.length < 2 }
				: undefined,
		opened: {
			// A window made narrow with a recipe open: the sheet waits until the recipe is closed.
			dish: gone || (!Card && onReadClose) ? undefined : dish,
			next,
			onClose: close,
		},
	}
}
