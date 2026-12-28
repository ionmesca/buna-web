// What the Library puts forward on its own: the rows over Everything (Quick tonight, Not cooked for a
// while, Want to Try) and the dish in the cookie. Pure; both read only the recipes at hand.
import { collectionMembers } from "./shelves"
import type { Collection, LibraryRecipe } from "./types"

const DAY = 86_400_000
/** Fewer recipes than this are seen at a glance: no sentence, no rows. */
export const ROOM_TO_CHOOSE = 10
const QUICK_MINUTES = 20
/** Fewer than this is not a row; a row is one look, not a second list. */
const ROW = { least: 3, most: 7 }
const RESTED_DAYS = 30
const JUST_COOKED_DAYS = 7
/** Nobody's dinner, by its tags or its name: a Library's recipes don't say which meal they are for. */
const NOT_DINNER =
	/\b(porridge|oats|granola|berr(y|ies)|(breakfast|dessert|snack|drink|smoothie|pancake|waffle|muffin|cookie|brownie|cheesecake|crumble|ice[ -]cream)s?)\b/i

const isDinner = ({ title, tags }: LibraryRecipe) => !NOT_DINNER.test([title, ...tags].join(" "))
const cookedSince = ({ lastMadeAt = 0 }: LibraryRecipe, days: number, now: number) =>
	now - lastMadeAt < days * DAY

export interface Row {
	id: "quick" | "rested" | "trial"
	title: string
	recipes: LibraryRecipe[]
	/** The collection it shows the start of. */
	collectionId?: string
}

/** The same recipes in another order every day, so Quick tonight is not the same seven for ever. */
function dealt(recipes: LibraryRecipe[], now: number) {
	const day = Math.floor((now - new Date(now).getTimezoneOffset() * 60_000) / DAY)
	const place = ({ id }: LibraryRecipe) => {
		let sum = day * 2654435761
		for (const letter of id) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619)
		return sum >>> 0
	}
	return recipes
		.map((recipe) => ({ recipe, at: place(recipe) }))
		.sort((a, b) => a.at - b.at)
		.map(({ recipe }) => recipe)
}

export function rowsFor(
	recipes: LibraryRecipe[],
	trial: Collection | undefined,
	now: number,
): Row[] {
	const live = recipes.filter((recipe) => !recipe.archived)
	if (live.length < ROOM_TO_CHOOSE) return []
	const quick = dealt(
		live.filter((r) => r.minutes !== undefined && r.minutes <= QUICK_MINUTES && isDinner(r)),
		now,
	).slice(0, ROW.most)
	const rested = live
		.filter((r) => r.lastMadeAt && !cookedSince(r, RESTED_DAYS, now) && !quick.includes(r))
		.sort((a, b) => b.timesMade - a.timesMade || (a.lastMadeAt ?? 0) - (b.lastMadeAt ?? 0))
	const wanted = trial ? collectionMembers(trial, new Map(live.map((r) => [r.id, r]))) : []
	const rows: Row[] = [
		{ id: "quick", title: "Quick tonight", recipes: quick },
		{ id: "rested", title: "Not cooked for a while", recipes: rested },
		{ id: "trial", title: trial?.name ?? "", recipes: wanted, collectionId: trial?.id },
	]
	return rows
		.filter((row) => row.recipes.length >= ROW.least)
		.map((row) => ({ ...row, recipes: row.recipes.slice(0, ROW.most) }))
}

/** The dish in the cookie: one of `recipes` at random, not one it has shown (`seen`), rather a dinner than
 *  a pudding, and rather one nobody has cooked these last days. */
export function surprise(
	recipes: LibraryRecipe[],
	seen: readonly string[],
	now: number,
	random: () => number = Math.random,
): LibraryRecipe | undefined {
	const last = seen.at(-1)
	const fresh = recipes.filter(({ id }) => !seen.includes(id))
	const dinners = fresh.filter(isDinner)
	const rested = dinners.filter((recipe) => !cookedSince(recipe, JUST_COOKED_DAYS, now))
	const others = recipes.filter(({ id }) => id !== last)
	const from = [rested, dinners, fresh, others, recipes].find((some) => some.length > 0) ?? []
	return from[Math.floor(random() * from.length)]
}
