// The Library's door to the one recipe menu (domains/recipe `RecipeMenuArea`, S6): Want to Try, Add to
// collection, Mark as cooked, Remove from this collection, Archive (asked first); Restore and Delete
// forever on the Archived shelf. The ⋯ on a card or a row, and the same rows on a right-click or a
// long press (RecipeGrid). "Add to collection" opens the Library's picker; rows the Library cannot
// open (Edit, Share) are left out by the menu itself; Add to plan opens Plan's sheet.
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { RecipeMore } from "@/domains/recipe"

const CIRCLE =
	"row-more press-scale relative grid size-(--icon-button) place-items-center rounded-full before:absolute before:-inset-[7px] before:content-['']"

const ON = {
	/** A dark scrim circle over the card's photo. */
	photo: cn(
		CIRCLE,
		// Two coats of the photo scrim: native's 35% disc, which holds the glyph on a pale photo.
		"text-ink-on-solid bg-scrim-photo bg-[linear-gradient(var(--color-scrim-photo),var(--color-scrim-photo))]",
	),
	/** A plain circle over a plate or a drawn picture, where the scrim reads muddy. */
	pale: cn(CIRCLE, "bg-card text-label-primary shadow-hairline"),
	/** A quiet glyph in a list row. */
	row: "row-more press-scale hover-wash grid size-(--touch-target) place-items-center rounded-full text-label-secondary pointer-fine:size-(--icon-button)",
}

export function RecipeMenuButton({ title, on }: { title: string; on: keyof typeof ON }) {
	return (
		<RecipeMore aria-label={`Recipe actions, ${title}`} data-tip="" className={ON[on]}>
			<Icon name="more" />
		</RecipeMore>
	)
}
