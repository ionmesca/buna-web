// The ⋯ on a Library card or row: the one recipe menu (domains/recipe `RecipeMenu`, S6) opened from
// the Library: Want to Try, Add to collection, Mark as made, Remove from this collection, Archive
// (asked first); Restore and Delete forever on the Archived shelf. A bottom drawer on the phone, an
// anchored menu on the desktop. "Add to collection" opens the Library's picker; rows the Library
// cannot open (Edit, Share) are left out by the menu itself; Add to plan opens Plan's sheet.
import { useSyncExternalStore } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { RecipeMenu as OneRecipeMenu } from "@/domains/recipe"

export interface RecipeMenuProps {
	recipeId: string
	title: string
	archived?: boolean
	/** The household's Want to Try and whether this recipe is in it. */
	trial?: { collectionId: string; filed: boolean }
	/** On a collection page: "Remove from <name>". */
	collection?: { id: string; name: string }
	/** "photo": a dark scrim circle over the card's photo; "row": a quiet glyph in a list row. */
	on?: "photo" | "row"
	desktop: boolean
	onPickCollections(recipeId: string): void
}

const TRIGGER = {
	photo: cn(
		"press-scale relative grid size-8 place-items-center rounded-full bg-scrim-photo text-ink-on-solid",
		"before:absolute before:-inset-1.5 before:content-['']",
	),
	row: "press-scale hover-wash grid size-(--touch-target) place-items-center rounded-full text-label-secondary pointer-fine:size-8",
}

// The Read page's frame breakpoint (ADR 0014): the menu is anchored from 700 px, a drawer below.
const DESKTOP = "(min-width: 700px)"

function subscribe(onChange: () => void) {
	const query = window.matchMedia(DESKTOP)
	query.addEventListener("change", onChange)
	return () => query.removeEventListener("change", onChange)
}

/** Whether a grid's menus open anchored (desktop) or as a drawer; read once per grid. */
export function useDesktop(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(DESKTOP).matches,
		() => true,
	)
}

export function RecipeMenu({
	recipeId,
	title,
	on = "photo",
	desktop,
	onPickCollections,
	...context
}: RecipeMenuProps) {
	return (
		<OneRecipeMenu
			context={{ recipeId, from: "library", ...context }}
			title={title}
			desktop={desktop}
			trigger={
				<button
					type="button"
					aria-label={`Recipe actions, ${title}`}
					data-tip=""
					className={TRIGGER[on]}
				>
					<Icon name="more" />
				</button>
			}
			onOpen={{ collections: () => onPickCollections(recipeId) }}
		/>
	)
}
