// Browsing the Library (pure): local search, what narrows it and what there is to choose from, the virtual
// shelves (Cooked, Archived), cover kinds for photoless shelves, and intake splitting.
// Native: CookbookView.swift 742-807 (search, filters), CookbookViewModel.swift (shelves, covers),
// PlatePlaceholder.swift DishKind(commonestIn:) (b8cabf95).

import { formatDuration } from "@/lib/duration"
import { FOODS, type Food, foodOf, isMadeOf } from "./foods"
import type { Collection, LibraryRecipe } from "./types"

/** Native: case-insensitive substring over title, cuisine or any tag, active recipes only. */
export function matchesSearch(recipe: LibraryRecipe, query: string): boolean {
	const needle = query.trim().toLocaleLowerCase()
	if (!needle) return true
	const hay = [recipe.title, recipe.cuisine ?? "", ...recipe.tags]
	return hay.some((text) => text.toLocaleLowerCase().includes(needle))
}

/** What ⌘K finds in the Library: recipes and collections (the kept shelves too) by the words typed,
 *  the ones whose name starts with them first. Nothing until something is typed. */
export function libraryMatches(
	recipes: LibraryRecipe[],
	collections: Pick<Collection, "id" | "name">[],
	query: string,
): { recipes: LibraryRecipe[]; collections: Pick<Collection, "id" | "name">[] } {
	const needle = query.trim().toLocaleLowerCase()
	if (!needle) return { recipes: [], collections: [] }
	const leads = (name: string) => (name.toLocaleLowerCase().startsWith(needle) ? 0 : 1)
	const shelves = [
		...collections,
		{ id: "cooked", name: SHELF_NAME.cooked },
		{ id: "archived", name: SHELF_NAME.archived },
	]
	return {
		recipes: visibleRecipes(recipes, query, NO_FILTER)
			.sort((a, b) => leads(a.title) - leads(b.title))
			.slice(0, MATCHES_SHOWN),
		collections: shelves
			.filter(({ name }) => name.toLocaleLowerCase().includes(needle))
			.sort((a, b) => leads(a.name) - leads(b.name)),
	}
}

/** Enough to choose from under ⌘K; the Library's own search shows them all. */
const MATCHES_SHOWN = 12

/** What narrows the Library: the sentence's gaps (time, food, cuisine) and the drawer's tags. The words of
 *  one list add up (or); the lists narrow each other (and). */
export interface LibraryFilter {
	tags: string[]
	/** "We have 20 minutes": no longer than this. An old link can hold several; the longest counts. */
	maxMinutes: number[]
	/** "We have all evening": an hour or more. */
	evening?: boolean
	/** "and chicken": one of FOODS, by id. */
	food?: string
	/** "feel like Thai". */
	cuisines: string[]
}

export const NO_FILTER: LibraryFilter = { tags: [], maxMinutes: [], cuisines: [] }

const EVENING_MINUTES = 60

export const filterCount = ({ tags, maxMinutes, cuisines, evening, food }: LibraryFilter) =>
	tags.length + maxMinutes.length + cuisines.length + (evening ? 1 : 0) + (food ? 1 : 0)

/** The sentence's part of the filter is chosen; the tags stand on their own. */
export const isWish = (filter: LibraryFilter) => filterCount({ ...filter, tags: [] }) > 0

export function matchesFilter(recipe: LibraryRecipe, filter: LibraryFilter): boolean {
	const { tags, maxMinutes, evening, cuisines } = filter
	const { minutes, cuisine } = recipe
	const food = foodOf(filter.food)
	if (tags.length && !tags.some((tag) => recipe.tags.includes(tag))) return false
	if (maxMinutes.length && !(minutes !== undefined && minutes <= Math.max(...maxMinutes)))
		return false
	if (evening && !(minutes !== undefined && minutes >= EVENING_MINUTES)) return false
	if (cuisines.length && !(cuisine && cuisines.includes(cuisine))) return false
	return !food || isMadeOf(recipe, food)
}

/** What the person sees in Everything: active recipes matching the search and the filter. */
export function visibleRecipes(
	recipes: LibraryRecipe[],
	query: string,
	filter: LibraryFilter,
): LibraryRecipe[] {
	return recipes.filter(
		(recipe) => !recipe.archived && matchesSearch(recipe, query) && matchesFilter(recipe, filter),
	)
}

/** What there is to choose from, built from the recipes: the tags, cuisines and foods they use. */
export interface Facets {
	tags: string[]
	cuisines: string[]
	foods: Food[]
}

export function filterFacets(recipes: LibraryRecipe[]): Facets {
	const live = recipes.filter((recipe) => !recipe.archived)
	const sorted = (names: string[]) => [...new Set(names)].sort((a, b) => a.localeCompare(b))
	return {
		tags: sorted(live.flatMap((recipe) => recipe.tags)),
		cuisines: sorted(live.flatMap((recipe) => recipe.cuisine ?? [])),
		foods: FOODS.filter((food) => live.some((recipe) => isMadeOf(recipe, food))),
	}
}

/** Puts a tag on the filter, or takes it off. */
export const toggleTag = (filter: LibraryFilter, tag: string): LibraryFilter => ({
	...filter,
	tags: filter.tags.includes(tag)
		? filter.tags.filter((each) => each !== tag)
		: [...filter.tags, tag],
})

/** "Everything · 48+" while pages remain, else the count. */
export function everythingCount(count: number, hasMore: boolean): string {
	return hasMore ? `${count}+` : String(count)
}

/** The meta line under a card's title: "40 min · Italian" (time, then cuisine). */
export function metaLine(recipe: Pick<LibraryRecipe, "minutes" | "cuisine">): string {
	const parts: string[] = []
	if (recipe.minutes !== undefined) parts.push(formatDuration(recipe.minutes))
	if (recipe.cuisine) parts.push(recipe.cuisine)
	return parts.join(" · ")
}

/** The shelves the Library keeps itself: named before anything has loaded. */
export const SHELF_NAME = { cooked: "Cooked", archived: "Archived" } as const

/** A virtual shelf: recipes the Library groups by what happened to them, not by a collection. */
export interface Shelf {
	id: "cooked" | "archived"
	name: string
	recipes: LibraryRecipe[]
}

/**
 * Cooked (made at least once or given a made date; most recent first, then by cook count, as
 * native) and Archived, from the loaded library.
 */
export function virtualShelves(recipes: LibraryRecipe[]): Shelf[] {
	const cooked = recipes
		.filter((recipe) => !recipe.archived && (recipe.timesMade > 0 || recipe.lastMadeAt != null))
		.sort((a, b) => (b.lastMadeAt ?? 0) - (a.lastMadeAt ?? 0) || b.timesMade - a.timesMade)
	const archived = recipes.filter((recipe) => recipe.archived)
	return [
		{ id: "cooked", name: SHELF_NAME.cooked, recipes: cooked },
		{ id: "archived", name: SHELF_NAME.archived, recipes: archived },
	]
}

const LINK = /https?:\/\/[^\s<>"']+/gi
const MAX_LINKS_AT_ONCE = 50

/**
 * What a paste holds: links (each its own import, deduplicated, at most 50 at once and `more` for the
 * next time), or, when it has no link, recipe text to import as told. Trailing punctuation is not part
 * of a link.
 */
export function splitIntake(input: string): { links: string[]; more?: string[]; text?: string } {
	const found = (input.match(LINK) ?? []).map((link) => link.replace(/[).,;:!?]+$/, ""))
	const links = [...new Set(found)]
	if (links.length > MAX_LINKS_AT_ONCE)
		return { links: links.slice(0, MAX_LINKS_AT_ONCE), more: links.slice(MAX_LINKS_AT_ONCE) }
	if (links.length > 0) return { links }
	const text = input.trim()
	return text ? { links: [], text } : { links: [] }
}
