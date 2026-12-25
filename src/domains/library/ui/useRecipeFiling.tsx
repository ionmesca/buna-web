// The Library's part of a recipe's ⋯ menu wherever a recipe is read (S6's Read page, its full page
// and the pane beside Plan): the household's Want to Try for that recipe (the card menu's row, run
// with this domain's file_recipes / unfile_recipes) and the collection picker behind "Add to
// collection". The host hands it to the Read page, which draws the picker with its menu and closes
// it (dismiss) when it leaves or shows another recipe, so a picker left open never reopens over
// the next recipe. Until the collections load, or with no Want to Try yet, the menu simply has no
// Want to Try row (native RecipeMenu.Trial is nil then too).
import { useCallback, useMemo, useState } from "react"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { useCollections } from "../data"
import { CollectionPicker } from "./CollectionPicker"

type Picking = { id: string; title: string }

export function useRecipeFiling() {
	const collections = useCollections()
	const [picking, setPicking] = useState<Picking | null>(null)
	useClosedWhenHidden(setPicking, null)
	const trial =
		collections.status === "ready"
			? collections.data.find((collection) => collection.isTrial)
			: undefined
	const close = useCallback(() => setPicking(null), [])
	return useMemo(
		() => ({
			trial: (recipeId: string) =>
				trial ? { collectionId: trial.id, filed: trial.recipeIds.includes(recipeId) } : undefined,
			pickCollections: (recipe: Picking) => setPicking(recipe),
			picker: <CollectionPicker recipe={picking} onClose={close} />,
			dismiss: close,
		}),
		[trial, picking, close],
	)
}
