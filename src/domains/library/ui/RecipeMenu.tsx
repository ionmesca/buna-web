// The Library's door to the one recipe menu (domains/recipe `RecipeMenu`, S6): Want to Try, Add to
// collection, Mark as made, Remove from this collection, Archive (asked first); Restore and Delete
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
	/** "photo": a dark scrim circle over the card's photo; "row": a quiet glyph in a list row. */
	on?: "photo" | "row"
}

/** With a pointer the ⋯ waits until it, or the keyboard, is on the recipe. A finger always sees it. */
const WAITS = cn(
	"pointer-fine:opacity-0 pointer-fine:group-hover/item:opacity-100",
	"pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100",
)

const TRIGGER = {
	photo: cn(
		// Two coats of the photo scrim: native's 35% disc, which holds the glyph on a pale photo.
		"press-scale relative grid size-(--icon-button) place-items-center rounded-full text-ink-on-solid",
		"bg-scrim-photo bg-[linear-gradient(var(--color-scrim-photo),var(--color-scrim-photo))]",
		"before:absolute before:-inset-[7px] before:content-['']",
		WAITS,
	),
	row: cn(
		"press-scale hover-wash grid size-(--touch-target) place-items-center rounded-full text-label-secondary pointer-fine:size-(--icon-button)",
		WAITS,
	),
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
					className={TRIGGER[on]}
				>
					<Icon name="more" />
				</button>
			}
		/>
	)
}
