// Edge parse for the Read page's reads: `recipes:getById` / `getBySlug` (a recipe row), the
// `cookLogs:listCookLogs` page and the compact `pantryItems:listItems`. Tolerant like native's
// RecipeDetailDTO.swift: every field is optional and a field of the wrong type reads as absent, so
// one odd row never blanks the page. Indexes stay stable (steps point at ingredients by index).
import { z } from "zod/mini"
import { offersTime } from "@/lib/stated-time"
import type { ImportNotice, ImportReadiness, Nutrition, Recipe, RecipeTimer } from "./recipe-model"

export type { Recipe } from "./recipe-model"

const opt = <T extends z.ZodMiniType>(schema: T) => z.catch(z.optional(schema), undefined)
const str = opt(z.string())
const num = opt(z.number())
const strings = z.pipe(
	z.catch(z.array(z.unknown()), []),
	z.transform((list) =>
		list.filter((item): item is string => typeof item === "string" && item.trim().length > 0),
	),
)
/** Each element parsed on its own; one that cannot parse reads as an empty object. */
const each = <T extends z.ZodMiniType>(schema: T) =>
	z.pipe(
		z.catch(z.array(z.unknown()), []),
		z.transform((list) => list.map((item) => z.catch(schema, schema.parse({})).parse(item))),
	)

/** Slug or raw name to the sentence-case voice: "olive-oil" → "Olive oil". */
export function humanizeName(raw: string): string {
	const spaced = raw.replace(/[-_]/g, " ").replace(/\s+/g, " ").trim()
	return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

const ingredient = z.catch(
	z.looseObject({
		raw: str,
		name: str,
		displayName: str,
		amount: num,
		unit: str,
		notes: str,
		section: str,
		imageUrl: str,
		category: str,
		ingredientId: str,
		unitNormalized: str,
		unitKind: str,
		unitSystem: str,
		amountCanonical: num,
		unitCanonical: str,
		amountEstimated: opt(z.boolean()),
	}),
	{},
)

const timer = z.catch(
	z.looseObject({ id: str, label: str, durationMinutes: num, durationMinutesMin: num }),
	{},
)

const step = z.catch(
	z.looseObject({
		text: str,
		timerMinutes: num,
		timers: each(timer),
		ingredientIndices: z.catch(z.array(z.unknown()), []),
		equipment: strings,
		tip: str,
		imageUrl: str,
	}),
	{ timers: [], ingredientIndices: [], equipment: [] },
)

const perServing = z.catch(
	z.looseObject({
		calories: num,
		proteinG: num,
		carbsG: num,
		fatG: num,
		saturatedFatG: num,
		fiberG: num,
		sugarG: num,
		sodiumMg: num,
	}),
	{},
)

const record = z.looseObject({
	_id: z.string(),
	slug: str,
	title: str,
	description: str,
	imageUrl: str,
	displayUrl: str,
	displaySourceUrl: str,
	cuisine: str,
	importReadiness: str,
	importNotice: opt(z.looseObject({ kind: str, dismissedAt: num })),
	servings: num,
	times: opt(z.looseObject({ prep: num, cook: num, total: num })),
	nutritionSummary: opt(
		z.looseObject({ perServing: opt(perServing), confidence: str, source: str }),
	),
	ingredients: each(ingredient),
	steps: each(step),
	preparation: opt(z.looseObject({})),
	preparationStatus: opt(
		z.looseObject({
			available: opt(z.boolean()),
			valid: opt(z.boolean()),
			stale: opt(z.boolean()),
		}),
	),
	// Read strictly: a list that cannot be read is no list, never an empty one ("no allergens").
	allergens: opt(
		z.looseObject({ contains: z.array(z.string()), mayContain: z.array(z.string()), note: str }),
	),
	tips: strings,
	source: opt(z.looseObject({ url: str, label: str })),
	sourceMeta: opt(
		z.looseObject({ platform: str, embedUrl: str, authorHandle: str, thumbnailUrl: str }),
	),
	lastMadeAt: num,
	timesMade: num,
	feedbackSummary: opt(z.looseObject({ upCount: num, downCount: num })),
	deletedAt: num,
})

const READINESS: readonly ImportReadiness[] = ["extracted", "needs_review", "cook_ready"]
const NOTICES: readonly ImportNotice[] = [
	"steps_written",
	"method_missing",
	"amounts_estimated",
	"steps_and_amounts_written",
]
const CONFIDENCE = ["high", "medium", "low", "none"] as const

type Record_ = z.output<typeof record>

function readTimers(raw: z.output<typeof step>, index: number, trusted: boolean): RecipeTimer[] {
	const text = raw.text ?? ""
	const timers = (raw.timers ?? []).flatMap((t) =>
		t.id && t.label && t.durationMinutes && offersTime(t.durationMinutes, text, trusted)
			? [
					{
						id: t.id,
						label: t.label,
						minutes: t.durationMinutes,
						fromMinutes: t.durationMinutesMin,
					},
				]
			: [],
	)
	if (timers.length > 0 || !raw.timerMinutes || !offersTime(raw.timerMinutes, text, trusted))
		return timers
	return [{ id: `step-${index}-legacy`, label: timerName(text), minutes: raw.timerMinutes }]
}

/** A timer's calm self-name from its step: the first short clause, never ending on a connective. */
export function timerName(text: string): string {
	const clause = text.split(/[,.]/)[0] ?? text
	const words = clause.split(" ").filter(Boolean).slice(0, 4)
	const danglers = new Set(["and", "or", "with", "the", "a", "an", "to", "of", "in"])
	while (words.length > 1 && danglers.has(words.at(-1)?.toLowerCase() ?? "")) words.pop()
	return words.join(" ")
}

function readNutrition(raw: Record_["nutritionSummary"]): Nutrition | undefined {
	if (!raw) return undefined
	const confidence = CONFIDENCE.find((c) => c === raw.confidence) ?? "none"
	const source = raw.source === "imported" || raw.source === "computed" ? raw.source : "other"
	const per = raw.perServing ?? {}
	return {
		calories: per.calories === undefined ? undefined : Math.trunc(per.calories),
		proteinG: per.proteinG,
		carbsG: per.carbsG,
		fatG: per.fatG,
		saturatedFatG: per.saturatedFatG,
		fiberG: per.fiberG,
		sugarG: per.sugarG,
		sodiumMg: per.sodiumMg,
		source,
		confidence,
	}
}

/**
 * The picture to show: the backend's screen-sized copy while it was made from the current photo (a
 * phone photo is often 3000 px and several MB), else the photo itself. Without a photo it is the one
 * the backend drew from the ingredients, which has no source.
 */
function screenPicture(raw: Record_) {
	const photo = raw.imageUrl || undefined
	const imageUrl = raw.displayUrl && raw.displaySourceUrl === photo ? raw.displayUrl : photo
	return { imageUrl, drawn: !photo && Boolean(imageUrl) }
}

function toRecipe(raw: Record_): Recipe {
	const importReadiness = READINESS.find((r) => r === raw.importReadiness)
	const trusted = importReadiness === undefined || importReadiness === "cook_ready"
	const usablePrep =
		raw.preparationStatus?.available === true &&
		raw.preparationStatus.valid === true &&
		raw.preparationStatus.stale === false
	const hasSource = raw.source !== undefined || raw.sourceMeta !== undefined
	return {
		id: raw._id,
		slug: raw.slug,
		title: raw.title?.trim() || "Recipe",
		...screenPicture(raw),
		cuisine: raw.cuisine,
		description: raw.description?.trim() || undefined,
		times: {
			prep: raw.times?.prep,
			cook: raw.times?.cook,
			total: raw.times?.total === undefined ? undefined : Math.trunc(raw.times.total),
		},
		servings: raw.servings === undefined ? 1 : Math.max(1, Math.trunc(raw.servings)),
		hasSourceServings: raw.servings !== undefined,
		importReadiness,
		importNotice:
			raw.importNotice?.dismissedAt === undefined
				? NOTICES.find((kind) => kind === raw.importNotice?.kind)
				: undefined,
		nutrition: readNutrition(raw.nutritionSummary),
		ingredients: raw.ingredients.map((i, index) => {
			const name = i.name ?? i.raw ?? "Ingredient"
			const label = i.displayName?.trim() ? i.displayName : humanizeName(name)
			const { raw: _raw, displayName: _display, ...rest } = i
			return {
				...rest,
				index,
				name,
				label,
				notes: i.notes?.trim() || undefined,
				section: i.section?.trim() || undefined,
			}
		}),
		steps: raw.steps.map((s, index) => ({
			index,
			text: s.text ?? "",
			timers: readTimers(s, index, trusted),
			ingredientIndices: (s.ingredientIndices ?? []).filter(
				(n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0,
			),
			equipment: s.equipment ?? [],
			tip: s.tip?.trim() || undefined,
			imageUrl: s.imageUrl || undefined,
		})),
		preparation: usablePrep ? raw.preparation : undefined,
		allergens: raw.allergens && {
			contains: raw.allergens.contains,
			mayContain: raw.allergens.mayContain,
			note: raw.allergens.note?.trim() || undefined,
		},
		tips: raw.tips,
		source: hasSource
			? {
					url: raw.source?.url,
					label: raw.source?.label,
					platform: raw.sourceMeta?.platform,
					authorHandle: raw.sourceMeta?.authorHandle,
					embedUrl: raw.sourceMeta?.embedUrl,
				}
			: undefined,
		timesMade: Math.max(0, Math.trunc(raw.timesMade ?? 0)),
		lastMadeAt: raw.lastMadeAt,
		feedback: {
			up: Math.trunc(raw.feedbackSummary?.upCount ?? 0),
			down: Math.trunc(raw.feedbackSummary?.downCount ?? 0),
		},
		archivedAt: raw.deletedAt,
	}
}

/** A recipe row, or null when the backend has none for this household. */
export const recipeSchema = z.nullable(z.pipe(record, z.transform(toRecipe)))
