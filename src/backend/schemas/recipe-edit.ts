// Edge parse for the recipe editor: the same `recipes:getById` / `getBySlug` row the Read page reads,
// kept in the shape `recipes:update` takes back. A sent ingredients or steps array replaces the
// stored one whole, so every row the person leaves alone must go back exactly as stored: each
// ingredient and step keeps its stored write fields (and only those, since the backend refuses an
// unknown key). Tolerant like recipe.ts: a field of the wrong type reads as absent.
import { z } from "zod"
import { humanizeName } from "./recipe"

const opt = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined)
const str = opt(z.string())
const num = opt(z.number())

/** One ingredient as `recipes:update` takes it (its validator's fields, nothing else). */
export interface IngredientWrite {
	raw: string
	name?: string
	amount?: number
	amountRange?: { min: number; max: number }
	section?: string
	optional?: boolean
	unit?: string
	unitNormalized?: string
	unitKind?: string
	unitSystem?: string
	amountCanonical?: number
	unitCanonical?: string
	notes?: string
	category?: string
	ingredientId?: string
	imageUrl?: string
}

export interface TimerWrite {
	id: string
	label: string
	durationMinutes: number
	durationMinutesMin?: number
}

/** One step as `recipes:update` takes it. */
export interface StepWrite {
	text: string
	timerMinutes?: number
	timers?: TimerWrite[]
	ingredientIndices?: number[]
	equipment?: string[]
	tip?: string
	imageUrl?: string
}

export interface EditIngredient {
	/** What the stored row says, to send back untouched. */
	write: IngredientWrite
	/** The name the Read page shows (display name, else the humanized name). */
	label: string
}

/** The recipe as the editor opens it. */
export interface RecipeEditSource {
	id: string
	title: string
	/** Absent when the source gave none. */
	servings?: number
	archived: boolean
	ingredients: EditIngredient[]
	steps: StepWrite[]
	tips: string[]
}

const range = opt(z.object({ min: z.number(), max: z.number() }))

// z.object (not loose): a stored key the update does not take is left behind, never sent.
const ingredient = z
	.object({
		raw: str,
		name: str,
		displayName: str,
		amount: num,
		amountRange: range,
		section: str,
		optional: opt(z.boolean()),
		unit: str,
		unitNormalized: str,
		unitKind: str,
		unitSystem: str,
		amountCanonical: num,
		unitCanonical: str,
		notes: str,
		category: str,
		ingredientId: str,
		imageUrl: str,
	})
	.catch({})

const timer = z
	.object({
		id: z.string(),
		label: z.string(),
		durationMinutes: z.number(),
		durationMinutesMin: num,
	})
	.optional()
	.catch(undefined)

const step = z
	.object({
		text: str,
		timerMinutes: num,
		timers: opt(z.array(timer)),
		ingredientIndices: opt(z.array(z.unknown())),
		equipment: opt(z.array(z.unknown())),
		tip: str,
		imageUrl: str,
	})
	.catch({})

const record = z.looseObject({
	_id: z.string(),
	title: str,
	servings: num,
	ingredients: z.array(z.unknown()).catch([]),
	steps: z.array(z.unknown()).catch([]),
	tips: z.array(z.unknown()).catch([]),
	deletedAt: num,
})

/** Drops absent keys, so a row goes back with exactly the fields it had. */
function defined<T extends object>(value: T): T {
	return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}

const strings = (list: unknown[] | undefined) =>
	(list ?? []).filter((item): item is string => typeof item === "string")

function readIngredient(raw: unknown): EditIngredient {
	const { displayName, raw: line, ...rest } = ingredient.parse(raw)
	const name = rest.name ?? line ?? "Ingredient"
	const label = displayName?.trim() ? displayName : humanizeName(name)
	// The backend requires the source line; a row without one (an old manual row) gets its own words.
	const write = defined({ ...rest, raw: line ?? label })
	return { write, label }
}

function readStep(raw: unknown): StepWrite {
	const parsed = step.parse(raw)
	const timers = (parsed.timers ?? []).flatMap((t) => (t ? [defined(t)] : []))
	const indices = (parsed.ingredientIndices ?? []).filter(
		(n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0,
	)
	const equipment = strings(parsed.equipment)
	return defined({
		text: parsed.text ?? "",
		timerMinutes: parsed.timerMinutes,
		timers: timers.length > 0 ? timers : undefined,
		ingredientIndices: indices.length > 0 ? indices : undefined,
		equipment: equipment.length > 0 ? equipment : undefined,
		tip: parsed.tip,
		imageUrl: parsed.imageUrl,
	})
}

function toSource(raw: z.output<typeof record>): RecipeEditSource {
	return {
		id: raw._id,
		title: raw.title?.trim() || "Recipe",
		servings: raw.servings === undefined || raw.servings < 1 ? undefined : Math.trunc(raw.servings),
		archived: raw.deletedAt !== undefined,
		ingredients: raw.ingredients.map(readIngredient),
		steps: raw.steps.map(readStep),
		tips: strings(raw.tips).filter((tip) => tip.trim().length > 0),
	}
}

/** A recipe row as the editor opens it, or null when the backend has none for this household. */
export const recipeEditSchema = record.transform(toSource).nullable()
