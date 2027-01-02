// Browsing the Library (pure): local search, what narrows it and what there is to choose from, the virtual
// shelves (Cooked, Archived), cover kinds for photoless shelves, and intake splitting.
// Native: CookbookView.swift 742-807 (search, filters), CookbookViewModel.swift (shelves, covers),
// PlatePlaceholder.swift DishKind(commonestIn:) (b8cabf95).

import { formatDuration } from "@/lib/duration"
import { FOODS, type Food, isFoodName, isMadeOf } from "./foods"
import type { Collection, LibraryRecipe } from "./types"

/** Native: substring over title, cuisine or any tag, active recipes only. Capitals don't count, and a hyphen is a
 *  space: "tex-mex" finds Tex Mex, "one pan" finds "One-pan pasta". */
export function matchesSearch(recipe: LibraryRecipe, query: string): boolean {
	const plain = (text: string) => text.toLocaleLowerCase().replaceAll("-", " ")
	const needle = plain(query).trim()
	const hay = [recipe.title, recipe.cuisine ?? "", ...recipe.tags]
	return hay.some((text) => plain(text).includes(needle))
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

/** What narrows the Library. The words of one list add up (or); the lists narrow each other (and). */
export interface LibraryFilter {
	/** No longer than this. An old link can hold several; the longest counts. */
	maxMinutes: number[]
	/** An hour or more, instead. */
	evening?: boolean
	/** Ids of FOODS. */
	foods: string[]
	/** Names of cuisines (`cuisineName`). */
	cuisines: string[]
	tags: string[]
}

export const NO_FILTER: LibraryFilter = { maxMinutes: [], foods: [], cuisines: [], tags: [] }

/** The times there are to choose from: at most so many minutes, or at least an evening's. */
const TIME_LIMITS = [20, 30, 45] as const
const EVENING_MINUTES = 60

export const isNarrowed = ({ maxMinutes, evening, foods, cuisines, tags }: LibraryFilter) =>
	Boolean(evening) || maxMinutes.length + foods.length + cuisines.length + tags.length > 0

export function matchesFilter(recipe: LibraryRecipe, filter: LibraryFilter): boolean {
	const { tags, maxMinutes, evening, cuisines, foods } = filter
	const { minutes, cuisine } = recipe
	if (tags.length && !tags.some((tag) => recipe.tags.includes(tag))) return false
	if (maxMinutes.length && !(minutes !== undefined && minutes <= Math.max(...maxMinutes)))
		return false
	if (evening && !(minutes !== undefined && minutes >= EVENING_MINUTES)) return false
	if (cuisines.length && !(cuisine && cuisines.includes(cuisine))) return false
	return !foods.length || FOODS.some((food) => foods.includes(food.id) && isMadeOf(recipe, food))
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

/** What there is to choose from: only what at least one recipe answers to. */
export interface Facets {
	maxMinutes: number[]
	evening: boolean
	foods: Food[]
	cuisines: string[]
	tags: string[]
}

export function filterFacets(recipes: LibraryRecipe[]): Facets {
	const live = recipes.filter((recipe) => !recipe.archived)
	const sorted = (names: string[]) => [...new Set(names)].sort((a, b) => a.localeCompare(b))
	const finds = (filter: Partial<LibraryFilter>) =>
		live.some((recipe) => matchesFilter(recipe, { ...NO_FILTER, ...filter }))
	return {
		maxMinutes: TIME_LIMITS.filter((minutes) => finds({ maxMinutes: [minutes] })),
		evening: finds({ evening: true }),
		foods: FOODS.filter(({ id }) => finds({ foods: [id] })),
		cuisines: sorted(live.flatMap((recipe) => recipe.cuisine ?? [])),
		tags: sorted(live.flatMap((recipe) => recipe.tags)).filter((tag) => !isFoodName(tag)),
	}
}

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
