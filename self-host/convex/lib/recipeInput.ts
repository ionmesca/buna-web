// The recipe format people's own agents write (self-host/AGENTS-RECIPES.md), turned into the row the
// app stores. Kept short on purpose: an ingredient is one line such as "250 g red lentils, rinsed"
// (lib/ingredientLine.ts reads it), and a step may name the ingredients it uses.
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import { type IngredientInput, ingredientRow } from "./ingredientLine"

export interface StepInput {
	text: string
	/** Ingredients this step uses: by their name as written in the ingredient line, or by their
	 *  place in the list, counted from 0. */
	uses?: Array<string | number>
	/** A timer for this step, in minutes, when the step states one. */
	minutes?: number
	/** For a step with more than one timer, or to name it: `{ label, minutes }` each. */
	timers?: Array<{ label?: string; minutes: number }>
	tip?: string
}

export interface RecipeInput {
	title: string
	description?: string
	servings?: number
	/** Minutes. */
	times?: { prep?: number; cook?: number; total?: number }
	cuisine?: string
	tags?: string[]
	ingredients: Array<string | IngredientInput | EditorRow>
	steps: Array<string | StepInput>
	tips?: string[]
	source?: { url?: string; label?: string }
	imageUrl?: string
	/** Per serving. */
	nutrition?: { calories?: number; proteinG?: number; carbsG?: number; fatG?: number }
}

/** An ingredient as the app's recipe editor sends it (src/domains/recipe/draft.ts): `raw` is the line. */
export type EditorRow = Omit<IngredientInput, "line"> & { raw: string }

const lineOf = (row: string | IngredientInput | EditorRow): string | IngredientInput => {
	if (typeof row !== "object" || row === null || !("raw" in row)) return row
	const { raw, ...said } = row
	return { ...said, line: raw }
}

const bad = (message: string) => fakeDomainError("invalid_input", message)
const positive = (n: unknown) =>
	typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined

export function recipeRow(input: RecipeInput) {
	const title = typeof input.title === "string" ? input.title.trim() : ""
	if (!title || title.length > 200) throw bad("A recipe needs a title of up to 200 characters.")
	if (!Array.isArray(input.ingredients) || input.ingredients.length > 200)
		throw bad("ingredients must be a list of up to 200 lines.")
	if (!Array.isArray(input.steps) || input.steps.length > 100)
		throw bad("steps must be a list of up to 100 steps.")
	const ingredients = input.ingredients.map((row) => ingredientRow(lineOf(row)))
	const indexOf = (use: string | number) => {
		if (typeof use === "number")
			return Number.isInteger(use) && use >= 0 && use < ingredients.length ? use : -1
		const wanted = String(use).trim().toLowerCase()
		const exact = ingredients.findIndex((row) => row.name === wanted)
		return exact >= 0
			? exact
			: ingredients.findIndex((row) => `${row.name}\n${row.raw.toLowerCase()}`.includes(wanted))
	}
	const steps = input.steps.map((step, at) => {
		const { text, uses, minutes, timers, tip }: StepInput =
			typeof step === "string" ? { text: step } : step
		if (typeof text !== "string" || !text.trim()) throw bad(`Step ${at + 1} has no text.`)
		const times = (timers ?? (minutes ? [{ minutes }] : [])).filter((timer) =>
			positive(timer?.minutes),
		)
		return {
			text: text.trim(),
			ingredientIndices: (uses ?? []).map(indexOf).filter((index) => index >= 0),
			timers: times.map((timer, n) => ({
				id: `step-${at}-${n}`,
				label: (timer.label?.trim() || text.trim()).slice(0, 40),
				durationMinutes: timer.minutes,
			})),
			...(tip ? { tip } : {}),
		}
	})
	const prep = positive(input.times?.prep)
	const cook = positive(input.times?.cook)
	const total =
		positive(input.times?.total) ?? (prep || cook ? (prep ?? 0) + (cook ?? 0) : undefined)
	const n = input.nutrition
	return {
		title,
		...(input.description ? { description: String(input.description).slice(0, 2000) } : {}),
		servings: Math.round(positive(input.servings) ?? 1),
		...(total ? { times: { prep, cook, total } } : {}),
		...(input.cuisine ? { cuisine: String(input.cuisine) } : {}),
		tags: Array.isArray(input.tags) ? input.tags.map(String).slice(0, 30) : [],
		ingredients,
		steps,
		tips: Array.isArray(input.tips) ? input.tips.map(String).slice(0, 30) : [],
		...(input.source?.url || input.source?.label
			? { source: { url: input.source.url, label: input.source.label } }
			: {}),
		...(input.imageUrl ? { imageUrl: String(input.imageUrl) } : {}),
		...(n
			? {
					nutritionSummary: {
						perServing: {
							calories: n.calories,
							proteinG: n.proteinG,
							carbsG: n.carbsG,
							fatG: n.fatG,
						},
						confidence: "medium",
						source: "imported",
					},
				}
			: {}),
	}
}

/** The stored fields an edit changes, from the ones it gives in the recipe format; the rest stay. */
export function editedFields(
	current: Record<string, unknown>,
	edits: Partial<RecipeInput>,
): Record<string, unknown> {
	const lines = (current.ingredients as Array<{ raw?: string }> | undefined) ?? []
	const row = recipeRow({
		title: String(edits.title ?? current.title),
		ingredients: edits.ingredients ?? lines.map((item) => String(item.raw ?? "")),
		steps: edits.steps ?? [],
		...edits,
	} as RecipeInput)
	const given = new Set(Object.keys(edits))
	return Object.fromEntries(
		Object.entries(row).filter(
			([key]) => given.has(key) || (key === "nutritionSummary" && given.has("nutrition")),
		),
	)
}
