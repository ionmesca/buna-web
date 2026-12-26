// The Library's door to the one recipe menu (domains/recipe `RecipeMenu`, S6): Want to Try, Add to
// collection, Mark as cooked, Remove from this collection, Archive (asked first); Restore and Delete
// forever on the Archived shelf. The ⋯ on a card or a row, and the same rows on a right-click or a
// long press (RecipeGrid). "Add to collection" opens the Library's picker; rows the Library cannot
// open (Edit, Share) are left out by the menu itself; Add to plan opens Plan's sheet.
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { RecipeMenu as OneRecipeMenu } from "@/domains/recipe"

export interface RecipeVerbs {
	recipeId: string
	archived?: boolean
	/** The household's Want to Try and whether this recipe is in it. */
	trial?: { collectionId: string; filed: boolean }
	/** On a collection page: "Remove from <name>". */
	collection?: { id: string; name: string }
	onPickCollections(recipeId: string): void
}

export interface RecipeMenuProps extends RecipeVerbs {
	title: string
	/** "photo": a dark scrim circle over the card's photo; "pale": a plain circle over a plate or a
	 *  drawn picture, where the scrim reads muddy; "row": a quiet glyph in a list row. */
	on?: "photo" | "pale" | "row"
}

const CIRCLE =
	"press-scale relative grid size-(--icon-button) place-items-center rounded-full before:absolute before:-inset-[7px] before:content-['']"

const TRIGGER = {
	photo: cn(
		CIRCLE,
		// Two coats of the photo scrim: native's 35% disc, which holds the glyph on a pale photo.
		"text-ink-on-solid bg-scrim-photo bg-[linear-gradient(var(--color-scrim-photo),var(--color-scrim-photo))]",
	),
	pale: cn(CIRCLE, "bg-card text-label-primary shadow-hairline"),
	row: "press-scale hover-wash grid size-(--touch-target) place-items-center rounded-full text-label-secondary pointer-fine:size-(--icon-button)",
}

export const recipeMenuTarget = ({ recipeId, onPickCollections, ...context }: RecipeVerbs) => ({
	context: { recipeId, from: "library" as const, ...context },
	onOpen: { collections: () => onPickCollections(recipeId) },
})

export function RecipeMenu({ title, on = "photo", ...verbs }: RecipeMenuProps) {
	return (
		<OneRecipeMenu
			{...recipeMenuTarget(verbs)}
			title={title}
			trigger={
				<button
					type="button"
					aria-label={`Recipe actions, ${title}`}
					data-tip=""
					className={cn("row-more", TRIGGER[on])}
				>
					<Icon name="more" />
				</button>
			}
		/>
	)
}
