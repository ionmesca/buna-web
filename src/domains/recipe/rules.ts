// The Read page's rules (pure): what the facts and household lines say, which nutrition rows show,
// which cook-log rows are history, what is still missing from the pantry, and which plan verbs a
// meal earns. Mirrors native RecipeBody.swift, RecipeReadView.swift (RecipeReadPlanContext),
// RecipeDetailStore.swift and PantryMatcher.swift. Types are structural so this file stays free
// of the backend (.dependency-cruiser.cjs › rules-are-pure).

import { formatDuration } from "@/lib/duration"

const NBSP = " "

/** A route param is a Convex id, a fake-backend id, or a recipe slug (heybuna.com/recipes/<slug>). */
export function recipeKey(param: string): { id: string } | { slug: string } {
	const looksLikeId = /^[0-9a-z]{30,40}$/.test(param) || /^[a-zA-Z]+_\d+$/.test(param)
	return looksLikeId && !param.includes("-") ? { id: param } : { slug: param }
}

/** "today", "yesterday", "3 days ago", "a week ago", "2 weeks ago", "3 months ago", "over a year ago". */
export function relativePast(at: number, now: number): string {
	const startOf = (ms: number) => new Date(new Date(ms).toDateString()).getTime()
	const days = Math.round((startOf(now) - startOf(at)) / 86_400_000)
	const phrase = (words: string) => words.replaceAll(" ", NBSP)
	if (days < 1) return "today"
	if (days === 1) return "yesterday"
	if (days < 7) return phrase(`${days} days ago`)
	if (days < 14) return phrase("a week ago")
	if (days < 61) return phrase(`${Math.floor(days / 7)} weeks ago`)
	if (days < 365) return phrase(`${Math.max(2, Math.floor(days / 30))} months ago`)
	return phrase("over a year ago")
}

interface FactsSource {
	times: { total?: number }
	nutrition?: { calories?: number; confidence: string }
}

/** The facts under the title: the total time, and kcal only when there is an estimate. */
export function recipeFacts({ times, nutrition }: FactsSource) {
	const facts: Array<{ icon: "clock" | "energy"; text: string }> = []
	if (times.total !== undefined && times.total > 0)
		facts.push({ icon: "clock", text: formatDuration(times.total) })
	if (nutrition && nutrition.confidence !== "none" && nutrition.calories !== undefined)
		facts.push({ icon: "energy", text: `${nutrition.calories.toLocaleString("en")} kcal` })
	return facts
}

const LONGEST_DESCRIPTION = 320

/** A recipe's own words about itself, to a whole sentence: an import may bring a page of them. */
export function shortDescription(description: string | undefined): string | undefined {
	const text = description?.replace(/\s+/g, " ").trim()
	if (!text || text.length <= LONGEST_DESCRIPTION) return text || undefined
	const start = text.slice(0, LONGEST_DESCRIPTION)
	const sentences = /^.*[.!?](?=\s)/.exec(start)?.[0]
	return sentences ?? `${start.slice(0, start.lastIndexOf(" "))}…`
}

/** "milk", "milk and eggs", "milk, eggs and gluten". */
export const listed = (items: readonly string[]) =>
	items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`

/** Protein, carbs and fat of a serving, with their share of its calories; the missing are left out. */
export function macros(n: { proteinG?: number; carbsG?: number; fatG?: number } | undefined) {
	const all = [
		{ name: "Protein", grams: n?.proteinG, kcalPerGram: 4 },
		{ name: "Carbs", grams: n?.carbsG, kcalPerGram: 4 },
		{ name: "Fat", grams: n?.fatG, kcalPerGram: 9 },
	] as const
	return all.flatMap(({ name, grams, kcalPerGram }) =>
		grams === undefined
			? []
			: [
					{
						name,
						kcal: grams * kcalPerGram,
						text: `${grams < 10 ? formatTenths(grams) : Math.round(grams)} g`,
					},
				],
	)
}

/** The ingredients in the parts the recipe is written in ("For the dough"), in its own order. */
export function inSections<I extends { section?: string }>(ingredients: readonly I[]) {
	const parts = new Map<string | undefined, I[]>()
	for (const ingredient of ingredients) {
		const part = parts.get(ingredient.section)
		if (part) part.push(ingredient)
		else parts.set(ingredient.section, [ingredient])
	}
	return [...parts].map(([title, items]) => ({ title, items }))
}

interface HistorySource {
	timesMade: number
	lastMadeAt?: number
	feedback: { up: number; down: number }
}

/** The household line, or null when the recipe was never cooked and never rated. */
export function householdLine(recipe: HistorySource, now: number) {
	const { timesMade, lastMadeAt, feedback } = recipe
	if (timesMade === 0 && feedback.up === 0 && feedback.down === 0) return null
	// Native says "Made 1 times"; the web counts in English (decision 2026-10-04-s6-read-page-web).
	const unit = timesMade === 1 ? "time" : "times"
	const times = `${timesMade}${NBSP}${unit}`
	const when = lastMadeAt === undefined ? undefined : relativePast(lastMadeAt, now)
	const spoken = [
		timesMade > 0
			? `Cooked ${timesMade} ${unit}${when ? ` · last time ${when.replaceAll(NBSP, " ")}` : ""}`
			: "Not cooked yet",
		...(feedback.up > 0 ? [`${feedback.up} liked`] : []),
		...(feedback.down > 0 ? [`${feedback.down} didn't`] : []),
	].join(", ")
	return { timesMade, times, when, up: feedback.up, down: feedback.down, spoken }
}

interface NutritionSource {
	calories?: number
	fatG?: number
	saturatedFatG?: number
	carbsG?: number
	sugarG?: number
	fiberG?: number
	proteinG?: number
	sodiumMg?: number
	source: string
	confidence: string
}

const formatTenths = (value: number) => String(Math.round(value * 10) / 10)
const grams = (value: number) => `${formatTenths(value)} g`

/** UK label order; saturates and sugars sit under their parent. Absent hides a row, 0 shows. */
export function nutritionRows(n: NutritionSource) {
	const rows: Array<{ label: string; value: string; subordinate: boolean }> = []
	const add = (label: string, value: string | undefined, subordinate = false) => {
		if (value !== undefined) rows.push({ label, value, subordinate })
	}
	add("Calories", n.calories === undefined ? undefined : `${n.calories} kcal`)
	add("Fat", n.fatG === undefined ? undefined : grams(n.fatG))
	add("Saturated fat", n.saturatedFatG === undefined ? undefined : grams(n.saturatedFatG), true)
	add("Carbohydrates", n.carbsG === undefined ? undefined : grams(n.carbsG))
	add("Sugars", n.sugarG === undefined ? undefined : grams(n.sugarG), true)
	add("Fibre", n.fiberG === undefined ? undefined : grams(n.fiberG))
	add("Protein", n.proteinG === undefined ? undefined : grams(n.proteinG))
	add("Sodium", n.sodiumMg === undefined ? undefined : `${Math.trunc(n.sodiumMg)} mg`)
	return rows
}

/** The Nutrition panel's rows and footnote, or nothing when there is nothing to show. */
export function nutritionSummary(n: NutritionSource | undefined) {
	if (!n || nutritionRows(n).length === 0) return null
	const caption =
		n.source === "imported"
			? "As published by the recipe's source."
			: n.confidence !== "high"
				? "An estimate from the recipe's ingredients."
				: undefined
	return { caption, rows: nutritionRows(n) }
}

interface Linked<I> {
	ingredients: readonly I[]
	steps: readonly { ingredientIndices: readonly number[] }[]
}

/** What a step uses. The amounts on the list are the whole recipe's, so an ingredient that two steps
 *  share says "in all" (docs/decisions/2026-12-01-cook-shared-amounts.md). */
export function stepIngredients<I>(recipe: Linked<I>, step: Linked<I>["steps"][number]) {
	return [...new Set(step.ingredientIndices)].flatMap((index) => {
		const ingredient = recipe.ingredients[index]
		const steps = recipe.steps.filter((other) => other.ingredientIndices.includes(index))
		return ingredient ? [{ ingredient, shared: steps.length > 1 }] : []
	})
}

interface CookEvent {
	eventType?: string
	sentiment: "up" | "down" | "none"
	note?: string
}

/** History keeps feedback, and Library cooks that carry a note or a feeling; bare marks are skipped. */
export function historyEntries<E extends CookEvent>(events: readonly E[]): E[] {
	return events.filter(
		(e) =>
			e.eventType === "feedback" ||
			(e.eventType === "manual" && (e.note !== undefined || e.sentiment !== "none")),
	)
}

// Slug dashes fold to spaces too, so a taxonomy slug ("olive-oil") meets the pantry's display name
// ("Olive oil"); native compares them raw and misses (decision 2026-10-04-s6-read-page-web).
const normalizeName = (s: string) =>
	s.replace(/[-_]/g, " ").trim().toLowerCase().replace(/\s+/g, " ")
const QUALIFIERS =
	"extra virgin |fresh |organic |large |small |medium |whole |raw |dried |frozen |canned ".split(
		"|",
	)
/** The backend's plural fold, once: "-ies"→"-y", "-oes"→"-o", "-ses"/"-ches" kept, "-es"/"-s" off. */
function singular(value: string): string {
	if (value.endsWith("ies")) return `${value.slice(0, -3)}y`
	if (value.endsWith("oes")) return value.slice(0, -2)
	if (value.endsWith("ses") || value.endsWith("ches")) return value
	if (value.endsWith("es")) return value.slice(0, -2)
	if (value.endsWith("s") && !value.endsWith("ss")) return value.slice(0, -1)
	return value
}

function dedupName(s: string): string {
	const value = normalizeName(s)
	const qualifier = QUALIFIERS.find((q) => value.startsWith(q))
	return normalizeName(singular(qualifier ? value.slice(qualifier.length) : value))
}

interface PantryEntry {
	name: string
	ingredientId?: string
}

/** On hand by taxonomy id, then exact name, then the qualifier-and-plural fold (backend order). */
export function onHand(item: PantryEntry, pantry: readonly PantryEntry[]): boolean {
	if (item.ingredientId && pantry.some((p) => p.ingredientId === item.ingredientId)) return true
	const exact = normalizeName(item.name)
	if (exact && pantry.some((p) => normalizeName(p.name) === exact)) return true
	const fuzzy = dedupName(item.name)
	return fuzzy !== "" && pantry.some((p) => dedupName(p.name) === fuzzy)
}

/** Ingredients with a quantity that the pantry does not already hold: the cart's "+N". */
export function missingIngredients<I extends PantryEntry & { amount?: number }>(
	ingredients: readonly I[],
	pantry: readonly PantryEntry[],
): I[] {
	return ingredients.filter((i) => i.amount !== undefined && !onHand(i, pantry))
}

/** Where the meal sits in time and how it was decided, as the Read page needs it. */
export interface MealState {
	status: "suggested" | "planned" | "cooked" | "skipped"
	when: "past" | "today" | "future"
	/** Agent alternatives a swap can pick from. */
	alternatives?: number
	/** One dish of a meal with several. */
	oneOfMany?: boolean
}

/** Which plan verbs a meal earns on its Read page (native RecipeReadPlanContext + shell gates). */
export function mealGates(meal: MealState) {
	const resolved = meal.status === "cooked" || meal.status === "skipped"
	const turnCame = meal.when !== "future"
	return {
		cookedAlready: meal.status === "planned" && turnCame,
		skip: !resolved && meal.when !== "past",
		remove: meal.status !== "cooked",
		swap: !resolved && meal.when !== "past" && (meal.alternatives ?? 0) > 0,
		/** A suggested meal's primary is "Add to plan" (accept); everything else cooks. */
		primary: meal.status === "suggested" ? ("accept" as const) : ("cook" as const),
	}
}

/** "Weeknight Pantry", "@soupnights", "example.com" or "Original recipe": never a raw URL. */
export function sourceName(source: { url?: string; label?: string; authorHandle?: string }) {
	if (source.label) return source.label
	if (source.authorHandle) return source.authorHandle
	try {
		if (source.url) return new URL(source.url).host.replace(/^www\./, "")
	} catch {
		// Not a URL: fall through to the plain name.
	}
	return "Original recipe"
}

/** The platform mark beside the source name (native PlatformGlyph): YouTube, Instagram, a video, or the web. */
export function sourceGlyph(source: { platform?: string; embedUrl?: string }): string {
	const platform = source.platform?.toLowerCase()
	if (platform === "youtube") return "youtube"
	if (platform === "instagram") return "instagram"
	if (platform === "tiktok" || source.embedUrl) return "video"
	return "globe"
}
