// The Library rail's shelves as data (pure; native CookbookView rail + CookbookViewModel covers):
// each collection, then Cooked and Archived, with the photos its cover shows and the dish its cream
// tag draws. Members come from the loaded Library, newest filed first, archived recipes left out.
import type { DishKind } from "@/design-system/art/plates"
import { coverKind, virtualShelves } from "./browse"
import type { Collection, LibraryRecipe } from "./types"

export interface ShelfCard {
	id: string
	name: string
	count: number
	coverUrls: string[]
	tagKind?: DishKind
	/** Cooked and Archived wear a small glyph so they read as shelves the Library keeps. */
	system?: "cooked" | "archived"
	members: LibraryRecipe[]
}

function card(id: string, name: string, members: LibraryRecipe[], count = members.length) {
	const photos = members.flatMap((member) => (member.imageUrl ? [member.imageUrl] : []))
	return {
		id,
		name,
		count,
		coverUrls: photos.slice(0, 4),
		tagKind: coverKind(members),
		members,
	} satisfies ShelfCard
}

/** One collection's live members, in the collection's order (newest filed first). */
export function collectionMembers(collection: Collection, byId: Map<string, LibraryRecipe>) {
	return collection.recipeIds.flatMap((id) => {
		const recipe = byId.get(id)
		return recipe && !recipe.archived ? [recipe] : []
	})
}

/**
 * Every shelf. Until the Library has loaded a collection's members, its count is the backend's and
 * its cover the backend's sample photos.
 */
export function shelfCards(recipes: LibraryRecipe[], collections: Collection[]): ShelfCard[] {
	const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]))
	const shelves: ShelfCard[] = collections.map((collection) => {
		const members = collectionMembers(collection, byId)
		const loading = collection.recipeIds.some((id) => !byId.has(id))
		if (!loading) return card(collection.id, collection.name, members)
		const shelf = card(collection.id, collection.name, members, collection.count)
		return shelf.coverUrls.length > 0
			? shelf
			: { ...shelf, coverUrls: collection.coverUrls.slice(0, 4), tagKind: undefined }
	})
	for (const shelf of virtualShelves(recipes))
		shelves.push({ ...card(shelf.id, shelf.name, shelf.recipes), system: shelf.id })
	return shelves
}
