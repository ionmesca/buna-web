// The Library's verbs for a recipe (native CookbookView card menu), shaped like S6's one recipe
// menu (`recipeMenuItems` in domains/recipe) so the Library can switch to it the moment S6 lands:
// Want to Try, Add to collection, Remove from this collection, Archive; Restore and Delete forever
// on the Archived shelf. S6's menu adds Add to plan, Mark as made, Share and Edit around these.
import type { IconName } from "@/design-system/icons/Icon"

export interface MenuEntry {
	key: string
	label: string
	icon: IconName
	action?: string
	input: Record<string, unknown>
	/** Opens the collection picker instead of running an action. */
	opens?: "collections"
	destructive?: boolean
	selected?: boolean
}

export interface LibraryMenuContext {
	recipeId: string
	archived?: boolean
	trial?: { collectionId: string; filed: boolean }
	/** On a collection page: "Remove from <name>". */
	collection?: { id: string; name: string }
}

export function libraryMenu(context: LibraryMenuContext): MenuEntry[] {
	const { recipeId, trial, collection } = context
	const id = { id: recipeId }
	if (context.archived)
		return [
			{ key: "restore", label: "Restore", icon: "undo", action: "restore_recipe", input: id },
			{
				key: "delete-forever",
				label: "Delete forever",
				icon: "delete",
				action: "destroy_recipe",
				input: id,
				destructive: true,
			},
		]
	const entries: MenuEntry[] = []
	if (trial && trial.collectionId !== collection?.id)
		entries.push({
			key: "want-to-try",
			label: trial.filed ? "In Want to Try" : "Add to Want to Try",
			icon: "bookmark",
			selected: trial.filed,
			action: trial.filed ? "unfile_recipes" : "file_recipes",
			input: { collectionId: trial.collectionId, recipeIds: [recipeId] },
		})
	entries.push({
		key: "add-to-collection",
		label: "Add to collection",
		icon: "addToCollection",
		opens: "collections",
		input: { recipeId },
	})
	if (collection)
		entries.push({
			key: "remove-from-collection",
			label: `Remove from ${collection.name}`,
			icon: "removeCircle",
			action: "unfile_recipes",
			input: { collectionId: collection.id, recipeIds: [recipeId] },
		})
	entries.push({
		key: "archive",
		label: "Archive",
		icon: "archive",
		action: "delete_recipe",
		input: id,
	})
	return entries
}
