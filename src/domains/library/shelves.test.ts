import { expect, test } from "vitest"
import { shelfCards } from "./shelves"
import type { Collection, LibraryRecipe } from "./types"

const recipe = (id: string, title: string, more: Partial<LibraryRecipe> = {}): LibraryRecipe => ({
	id,
	title,
	tags: [],
	timesMade: 0,
	addedAt: 0,
	archived: false,
	...more,
})
const collection = (
	id: string,
	recipeIds: string[],
	more: Partial<Collection> = {},
): Collection => ({
	id,
	name: id,
	isTrial: false,
	count: recipeIds.length,
	recipeIds,
	sampleTitles: [],
	coverUrls: [],
	...more,
})

test("a shelf's cover is its members' photos; a photoless shelf wears the tag of its commonest dish", () => {
	const recipes = [
		recipe("a", "Lemon farfalle"),
		recipe("b", "Pasta e fagioli"),
		recipe("c", "Greek salad"),
		recipe("d", "Miso salmon", { imageUrl: "/salmon.webp" }),
		recipe("e", "Old lasagne", { archived: true }),
	]
	const [plain, photo, cooked, archived] = shelfCards(recipes, [
		collection("Pasta", ["a", "b", "c", "e"]),
		collection("Fish", ["d", "c"]),
	])
	expect(plain).toMatchObject({ name: "Pasta", count: 3, coverUrls: [], tagKind: "pasta" })
	expect(plain?.members.map((m) => m.id)).toEqual(["a", "b", "c"])
	expect(photo).toMatchObject({ coverUrls: ["/salmon.webp"], tagKind: undefined })
	expect(cooked).toMatchObject({ id: "cooked", system: "cooked", count: 0 })
	expect(archived).toMatchObject({ id: "archived", count: 1 })
})

test("while members are still loading, the backend's sample photos stand in", () => {
	const [shelf] = shelfCards([], [collection("Soups", ["x", "y"], { coverUrls: ["/soup.webp"] })])
	expect(shelf).toMatchObject({ count: 2, coverUrls: ["/soup.webp"], tagKind: undefined })
})
