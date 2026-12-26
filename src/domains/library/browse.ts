// Browsing the Library (pure): local search, the filter drawer's facets and algebra, the virtual
// shelves (Cooked, Archived), cover kinds for photoless shelves, and intake splitting.
// Native: CookbookView.swift 742-807 (search, filters), CookbookViewModel.swift (shelves, covers),
// PlatePlaceholder.swift DishKind(commonestIn:) (b8cabf95).

import { type DishKind, dishKind } from "@/design-system/art/plates"
import { formatDuration } from "@/lib/duration"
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

/** The filter drawer's selection: OR inside a section, AND across sections. */
export interface LibraryFilter {
	tags: string[]
	/** "Under 30 min" (30) and "Under 1 hour" (60); a recipe matches if it fits any picked limit. */
	maxMinutes: number[]
	cuisines: string[]
}

export const NO_FILTER: LibraryFilter = { tags: [], maxMinutes: [], cuisines: [] }

export const TIME_LIMITS = [
	{ minutes: 30, label: "Under 30 min" },
	{ minutes: 60, label: "Under 1 hour" },
] as const

export const filterCount = (filter: LibraryFilter) =>
	filter.tags.length + filter.maxMinutes.length + filter.cuisines.length

export function matchesFilter(recipe: LibraryRecipe, filter: LibraryFilter): boolean {
	if (filter.tags.length && !filter.tags.some((tag) => recipe.tags.includes(tag))) return false
	if (
		filter.maxMinutes.length &&
		!filter.maxMinutes.some((limit) => recipe.minutes !== undefined && recipe.minutes <= limit)
	)
		return false
	if (filter.cuisines.length && !(recipe.cuisine && filter.cuisines.includes(recipe.cuisine)))
		return false
	return true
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

/** The drawer's sections, built from the data: tags and cuisines the library actually uses. */
export function filterFacets(recipes: LibraryRecipe[]): { tags: string[]; cuisines: string[] } {
	const tags = new Set<string>()
	const cuisines = new Set<string>()
	for (const recipe of recipes) {
		if (recipe.archived) continue
		for (const tag of recipe.tags) tags.add(tag)
		if (recipe.cuisine) cuisines.add(recipe.cuisine)
	}
	const sorted = (set: Set<string>) => [...set].sort((a, b) => a.localeCompare(b))
	return { tags: sorted(tags), cuisines: sorted(cuisines) }
}

/** Toggles one option in one section of the filter. */
export function toggleFilter<K extends keyof LibraryFilter>(
	filter: LibraryFilter,
	section: K,
	value: LibraryFilter[K][number],
): LibraryFilter {
	const current = filter[section] as Array<LibraryFilter[K][number]>
	const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
	return { ...filter, [section]: next }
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

/**
 * The dish a photoless shelf's cream tag draws: the kind named most often in its first 24 titles,
 * ties to the earliest; none when any member has a photo or no title names a kind.
 */
export function coverKind(
	members: Array<Pick<LibraryRecipe, "title" | "imageUrl">>,
): DishKind | undefined {
	if (members.length === 0 || members.some((member) => member.imageUrl)) return undefined
	const tally = new Map<DishKind, number>()
	let best: DishKind | undefined
	for (const member of members.slice(0, 24)) {
		const kind = dishKind(member.title)
		if (kind === "unknown") continue
		const count = (tally.get(kind) ?? 0) + 1
		tally.set(kind, count)
		if (!best || count > (tally.get(best) ?? 0)) best = kind
	}
	return best
}

const LINK = /https?:\/\/[^\s<>"']+/gi
export const MAX_LINKS_AT_ONCE = 50

/**
 * What a paste holds: links (each its own import, deduplicated, at most 50), or, when it has no
 * link, recipe text to import as told. Trailing punctuation is not part of a link.
 */
export function splitIntake(input: string): { links: string[]; text?: string } {
	const found = (input.match(LINK) ?? []).map((link) => link.replace(/[).,;:!?]+$/, ""))
	const links = [...new Set(found)].slice(0, MAX_LINKS_AT_ONCE)
	if (links.length > 0) return { links }
	const text = input.trim()
	return text ? { links: [], text } : { links: [] }
}
