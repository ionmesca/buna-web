// Shopping's pure rules (no React, no backend), mirrored from native GroceryGroups,
// GroceryCategory and the Shopping/Pantry view models. Groupings never drop or reorder a line
// within its group: checking dims a row in place until Clear. Sections are resolved by id from the
// list as it stands, so a bulk action never acts on ids captured before the list changed.

export type Aisle =
	| "produce"
	| "bakery"
	| "meat"
	| "seafood"
	| "dairy"
	| "pantry"
	| "frozen"
	| "beverages"
	| "household"
	| "other"

export type Grouping = "aisle" | "recipe"

/** The store walk: aisle order, label and the design-system icon a row's chip wears. */
export const AISLES: ReadonlyArray<{ id: Aisle; label: string; icon: string }> = [
	{ id: "produce", label: "Produce", icon: "produce" },
	{ id: "bakery", label: "Bakery", icon: "bakery" },
	{ id: "meat", label: "Meat", icon: "forkKnife" },
	{ id: "seafood", label: "Seafood", icon: "seafood" },
	{ id: "dairy", label: "Dairy", icon: "dairy" },
	{ id: "pantry", label: "Pantry", icon: "packaged" },
	{ id: "frozen", label: "Frozen", icon: "frozen" },
	{ id: "beverages", label: "Beverages", icon: "coffee" },
	{ id: "household", label: "Household", icon: "basket" },
	{ id: "other", label: "Other", icon: "bag" },
]

const SYNONYMS: Record<string, Aisle> = {}
for (const [aisle, words] of Object.entries({
	produce: "produce fruit fruits vegetables veg herbs herb|fruits & vegetables",
	bakery: "bakery bread breads",
	meat: "meat poultry deli",
	seafood: "seafood fish",
	dairy: "dairy eggs cheese|dairy & eggs",
	pantry:
		"pantry baking canned condiments spices grains grain oils snacks legumes legume nuts nut|dry goods",
	frozen: "frozen",
	beverages: "beverages drinks beverage",
	household: "household cleaning home|paper goods",
}) as Array<[Aisle, string]>) {
	const [single, phrases = ""] = words.split("|")
	for (const word of [...(single?.split(" ") ?? []), ...phrases.split(",").filter(Boolean)])
		SYNONYMS[word] = aisle
}

/** The backend's free-form category on the store walk. Unknown (incl. personal, pet) is Other. */
export function aisleOf(raw: string | undefined): Aisle {
	return SYNONYMS[raw?.trim().toLowerCase() ?? ""] ?? "other"
}

export interface Amount {
	value: number
	unit?: string
}

/** One reason a line is on the list (the ledger's `sources`). */
export interface GrocerySource {
	origin: { kind: "recipe"; id: string; title: string } | { kind: "you" }
	/** The ledger row's own id: identity only, never a mutation target. */
	itemId?: string
	amount?: number
	unit?: string
}

/** One line on the list. A check addresses the line id. */
export interface Grocery {
	id: string
	name: string
	amount?: number
	unit?: string
	aisle: Aisle
	/** Legacy provenance: the meals behind it, for households without the ledger. */
	meals: string[]
	/** The ledger's breakdown; undefined means the backend sent none (the legacy path). */
	sources?: GrocerySource[]
	imageUrl?: string
	checked: boolean
	version: number
}

/** A line as one section shows it, with that section's amount (or none, when unknown). */
export interface Row {
	key: string
	line: Grocery
	amount?: Amount
}

export interface Section {
	id: string
	title: string
	grouping: Grouping
	rows: Row[]
	/** Distinct line ids in the order the section lists them. */
	itemIds: string[]
	checkedIds: string[]
	/** Lines another section also shows (By recipe only). */
	sharedIds: string[]
	/** What Remove all may take: everything not shared with another section. */
	removableIds: string[]
	done: number
	total: number
	/** "Added by you, 7 of 16 checked. Section actions." */
	label: string
}

export const ADDED_BY_YOU = "Added by you"

/** The name a person reads for a backend row: the hydrated visual name, the display name, else
 *  the stored (often lowercase) name with its first letter raised. */
export function displayName(row: {
	name: string
	displayName?: string
	ingredientVisual?: { displayName?: string }
}): string {
	const visual = row.ingredientVisual?.displayName?.trim()
	if (visual) return visual
	const display = row.displayName?.trim()
	if (display) return display
	return row.name.charAt(0).toUpperCase() + row.name.slice(1)
}

const amountOf = (value: number | undefined, unit?: string): Amount | undefined =>
	value === undefined ? undefined : { value, unit }

function toSection(
	id: string,
	title: string,
	grouping: Grouping,
	rows: Row[],
	shared: Set<string>,
) {
	const itemIds: string[] = []
	const checkedIds: string[] = []
	for (const { line } of rows) {
		if (itemIds.includes(line.id)) continue
		itemIds.push(line.id)
		if (line.checked) checkedIds.push(line.id)
	}
	const sharedIds = itemIds.filter((itemId) => shared.has(itemId))
	return {
		id,
		title,
		grouping,
		rows,
		itemIds,
		checkedIds,
		sharedIds,
		removableIds: itemIds.filter((itemId) => !shared.has(itemId)),
		done: checkedIds.length,
		total: itemIds.length,
		label: `${title}, ${checkedIds.length} of ${itemIds.length} checked. Section actions.`,
	} satisfies Section
}

function byAisle(lines: Grocery[]): Section[] {
	return AISLES.flatMap(({ id, label }) => {
		const rows = lines
			.filter((line) => line.aisle === id)
			.map((line) => ({ key: `${id}#${line.id}`, line, amount: amountOf(line.amount, line.unit) }))
		return rows.length ? [toSection(id, label, "aisle", rows, new Set())] : []
	})
}

interface Bucket {
	title: string
	rows: Row[]
}

/** Recipe buckets in first-seen order, "Added by you" moved (not sorted) to the end. */
function recipeBuckets(lines: Grocery[]): Array<[string, Bucket]> {
	const ledger = lines.some((line) => line.sources !== undefined)
	const buckets = new Map<string, Bucket>()
	const put = (key: string, title: string, row: Row) => {
		const bucket = buckets.get(key) ?? { title, rows: [] }
		bucket.rows.push(row)
		buckets.set(key, bucket)
	}
	for (const line of lines) {
		const own = amountOf(line.amount, line.unit)
		if (!ledger) {
			const meal = line.meals[0]
			put(meal ?? ADDED_BY_YOU, meal ?? ADDED_BY_YOU, {
				key: `${meal}#${line.id}`,
				line,
				amount: own,
			})
			continue
		}
		if (!line.sources?.length) {
			put(ADDED_BY_YOU, ADDED_BY_YOU, { key: `you#${line.id}`, line, amount: own })
			continue
		}
		line.sources.forEach((source, index) => {
			const key = source.origin.kind === "recipe" ? source.origin.id : ADDED_BY_YOU
			const title = source.origin.kind === "recipe" ? source.origin.title : ADDED_BY_YOU
			const amount = amountOf(source.amount, source.unit)
			put(key, title, { key: `${key}#${line.id}#${source.itemId ?? `at${index}`}`, line, amount })
		})
	}
	const entries = [...buckets.entries()]
	const sink = entries.findIndex(([key]) => key === ADDED_BY_YOU)
	if (sink >= 0) entries.push(...entries.splice(sink, 1))
	return entries
}

function byRecipe(lines: Grocery[]): Section[] {
	const buckets = recipeBuckets(lines)
	const seen = new Set<string>()
	const shared = new Set<string>()
	for (const [, bucket] of buckets)
		for (const itemId of new Set(bucket.rows.map((row) => row.line.id)))
			if (seen.has(itemId)) shared.add(itemId)
			else seen.add(itemId)
	return buckets.map(([key, bucket]) => toSection(key, bucket.title, "recipe", bucket.rows, shared))
}

/** The list grouped by aisle (store walk) or by recipe ("Added by you" last). */
export function sectionsFor(lines: Grocery[], grouping: Grouping): Section[] {
	return grouping === "aisle" ? byAisle(lines) : byRecipe(lines)
}

/** One section by id, from the list as it stands now under that grouping; undefined when gone. */
export function findSection(lines: Grocery[], grouping: Grouping, id: string): Section | undefined {
	return sectionsFor(lines, grouping).find((section) => section.id === id)
}

export const plural = (count: number, one: string, many: string) =>
	`${count} ${count === 1 ? one : many}`

export const NOTHING_TO_REMOVE =
	"Everything here is also needed for another meal, so this section has nothing of its own to remove."

/** The Remove all confirm: the button (null when nothing may go) and the one fact worth saying. */
export function removeAllCopy(section: Section): { button: string | null; note: string | null } {
	const count = section.removableIds.length
	if (count === 0) return { button: null, note: NOTHING_TO_REMOVE }
	const kept = section.total - count
	return {
		button: `Remove ${plural(count, "item", "items")}`,
		note:
			kept > 0
				? `${plural(kept, "item is", "items are")} also needed for another meal, so ${kept === 1 ? "it stays" : "they stay"}.`
				: null,
	}
}

export function checkedCount(lines: Grocery[]): number {
	return lines.filter((line) => line.checked).length
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

/** "3 minutes ago", "2 hours ago", "yesterday"; under a minute is "just now". */
export function relativeTime(since: number, now: number): string {
	const seconds = Math.round((since - now) / 1000)
	if (Math.abs(seconds) < 60) return "just now"
	const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
		["minute", 60],
		["hour", 3600],
		["day", 86_400],
		["week", 604_800],
	]
	let [unit, size] = steps[0] as [Intl.RelativeTimeFormatUnit, number]
	for (const step of steps) if (Math.abs(seconds) >= step[1]) [unit, size] = step
	return relative.format(Math.round(seconds / size), unit)
}

/** The list admits it stopped keeping up; the stamp is when the backend's resync first failed. */
export function staleLine(since: number | undefined, now: number): string {
	const base = "This list may be out of date."
	return since === undefined ? base : `${base} It stopped updating ${relativeTime(since, now)}.`
}

/** The Shopping units control's face: the lens in force is the icon. */
export function unitsGlyph(lens: "original" | "metric" | "us"): string {
	return lens === "original" ? "mix" : lens === "metric" ? "g" : "oz"
}
