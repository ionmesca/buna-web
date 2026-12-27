// A recipe as an agent reads it: the format it writes one in (self-host/AGENTS-RECIPES.md), so what it
// read can go back with one line changed.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { type IngredientInput, ingredientRow } from "./ingredientLine"
import type { StepInput } from "./recipeInput"
import { type Field, list, object } from "./toolInput"

interface StoredIngredient {
	raw?: string
	name?: string
	displayName?: string
	amount?: number
	amountRange?: { min: number; max: number }
	unit?: string
	notes?: string
	amountEstimated?: boolean
}

interface StoredStep {
	text: string
	ingredientIndices?: number[]
	timers?: Array<{ label?: string; durationMinutes: number }>
	tip?: string
}

const ingredientsOf = (recipe: FakeDoc) => (recipe.ingredients as StoredIngredient[]) ?? []
const stepsOf = (recipe: FakeDoc) => (recipe.steps as StoredStep[]) ?? []

/** A line put together from its parts, for one whose written words say something that was taken out. */
function writtenFrom({ amount, amountRange, unit, notes }: StoredIngredient, name: string): string {
	const much = amountRange ? `${amountRange.min}–${amountRange.max}` : amount
	return [[much, unit, name].filter(Boolean).join(" "), notes].filter(Boolean).join(", ")
}

/** The line as it was written, with its parts beside it when the line alone doesn't say them. The
 *  app's editor changes the parts and leaves the written words, so the parts are what counts. */
function lineOf(item: StoredIngredient): string | IngredientInput {
	const written = String(item.raw ?? item.displayName ?? item.name ?? "")
	const name = item.displayName ?? item.name ?? written
	const first = ingredientRow(written)
	const outdated =
		(first.amount !== undefined && item.amount === undefined) || (first.notes && !item.notes)
	const raw = outdated ? writtenFrom(item, name) : written
	const line = item.amountEstimated ? `~${raw}` : raw
	const read = ingredientRow(line)
	const same = (["amount", "unit", "notes", "amountRange"] as const).every(
		(part) => JSON.stringify(read[part]) === JSON.stringify(item[part] || undefined),
	)
	const named = [read.name, read.displayName.toLowerCase()].join("\n")
	if (same && named === [item.name ?? name, name].join("\n").toLowerCase()) return line
	return {
		line,
		name,
		...(item.amount !== undefined ? { amount: item.amount } : {}),
		...(item.amountRange ? { amountRange: item.amountRange } : {}),
		...(item.unit ? { unit: item.unit } : {}),
		...(item.notes ? { notes: item.notes } : {}),
	}
}

function stepOf(step: StoredStep): string | StepInput {
	const uses = step.ingredientIndices ?? []
	const timers = step.timers ?? []
	if (uses.length === 0 && timers.length === 0 && !step.tip) return step.text
	return {
		text: step.text,
		// By place: two lines may share a name.
		...(uses.length > 0 ? { uses } : {}),
		...(timers.length > 0
			? {
					timers: timers.map(({ label, durationMinutes }) => ({
						label: label?.slice(0, 80),
						minutes: durationMinutes,
					})),
				}
			: {}),
		...(step.tip ? { tip: step.tip } : {}),
	}
}

/** The same words for the same thing, whatever order an agent sends the parts in. */
const words = (sent: unknown): string =>
	JSON.stringify(sent, (_, value) =>
		value && typeof value === "object" && !Array.isArray(value)
			? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
			: value,
	)

/**
 * The fields to store for an edit, with each line and step that came back as it was read kept as it is
 * stored: the format is shorter than what Buna knows of a line (its aisle, its picture's name). A step
 * only in its own place, since its timers are named by it.
 */
export function keptAsStored(
	recipe: FakeDoc,
	edits: { ingredients?: unknown[]; steps?: unknown[] },
	fields: Record<string, unknown>,
): Record<string, unknown> {
	const kept = { ...fields }
	const { ingredients, steps } = edits
	if (ingredients) {
		const known = new Map(ingredientsOf(recipe).map((item) => [words(lineOf(item)), item]))
		kept.ingredients = (fields.ingredients as unknown[]).map(
			(made, at) => known.get(words(ingredients[at])) ?? made,
		)
	}
	if (steps) {
		const known = stepsOf(recipe)
		kept.steps = (fields.steps as unknown[]).map((made, at) =>
			known[at] && words(stepOf(known[at])) === words(steps[at]) ? known[at] : made,
		)
	}
	return kept
}

const dayOf = (at: unknown) =>
	typeof at === "number" ? new Date(at).toISOString().slice(0, 10) : undefined

const totalOf = (recipe: FakeDoc) => (recipe.times as { total?: number } | undefined)?.total

/** What choosing a meal takes: no ingredients or steps. */
export const recipeSummary = (recipe: FakeDoc) => ({
	id: recipe._id,
	title: recipe.title,
	totalMinutes: totalOf(recipe),
	servings: recipe.servings,
	cuisine: recipe.cuisine,
	tags: recipe.tags,
	timesMade: recipe.timesMade || undefined,
	lastMade: dayOf(recipe.lastMadeAt),
})

export const wholeRecipe = (recipe: FakeDoc) => ({
	...recipeSummary(recipe),
	description: recipe.description,
	times: recipe.times,
	ingredients: ingredientsOf(recipe).map(lineOf),
	steps: stepsOf(recipe).map(stepOf),
	tips: recipe.tips,
	source: recipe.source,
	nutrition: (recipe.nutritionSummary as { perServing?: object } | undefined)?.perServing,
})

const text = (maxLength: number, description?: string): Field => ({
	type: "string",
	minLength: 1,
	maxLength,
	...(description ? { description } : {}),
})
const minutes: Field = { type: "number", minimum: 0, maximum: 10_000 }

const INGREDIENTS = list(
	{
		type: ["string", "object"],
		minLength: 1,
		maxLength: 500,
		properties: {
			line: text(500),
			name: text(200),
			amount: { type: "number", minimum: 0 },
			unit: text(40),
			notes: text(300),
			amountRange: object({ min: { type: "number" }, max: { type: "number" } }, ["min", "max"]),
		},
		required: ["line"],
	},
	200,
	'One line each: amount, unit, name, then notes after a comma: "250 g red lentils, rinsed". Put ~ in front of an amount you estimated. When a line doesn\'t read that way, say what it means: { line, name, amount, unit, notes }.',
)

const STEPS = list(
	{
		type: ["string", "object"],
		minLength: 1,
		maxLength: 4000,
		properties: {
			text: text(4000),
			uses: {
				type: "array",
				maxItems: 100,
				items: { type: ["string", "integer"], maxLength: 500 },
				description: "The ingredients this step needs: words from their lines, or places from 0.",
			},
			minutes,
			timers: list(object({ label: text(80), minutes }, ["minutes"]), 10),
			tip: text(1000),
		},
		required: ["text"],
	},
	100,
	"Text, or { text, uses, minutes, tip }. Give a timer (minutes, or timers for several) only when the recipe states the time. Write steps in your own words rather than copying a page whole.",
)

const SERVINGS: Field = { type: "integer", minimum: 1, maximum: 100 }
const TIPS = list(text(1000), 30)

/** What update_recipe may change: the fields the app's own editor has. */
export const EDITS = {
	title: text(200),
	servings: SERVINGS,
	ingredients: INGREDIENTS,
	steps: STEPS,
	tips: TIPS,
}

export const RECIPE = {
	...EDITS,
	description: text(2000),
	times: object({ prep: minutes, cook: minutes, total: minutes }, [], "Minutes."),
	cuisine: text(80),
	tags: list(text(60), 30),
	source: object(
		{ url: text(2000), label: text(200) },
		[],
		"Where it came from. Always credit it.",
	),
	imageUrl: {
		type: "string",
		maxLength: 2000,
		pattern: "^https://",
		description: "The https address of a photo of the dish.",
	},
	nutrition: object(
		{
			calories: { type: "number", minimum: 0 },
			proteinG: { type: "number", minimum: 0 },
			carbsG: { type: "number", minimum: 0 },
			fatG: { type: "number", minimum: 0 },
		},
		[],
		"Per serving.",
	),
} satisfies Record<string, Field>
