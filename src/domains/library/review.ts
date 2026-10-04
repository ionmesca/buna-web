// The import review editor's rules (pure; native ImportDraft.swift): seed an editable draft from
// the extraction, say what review should flag, and build the `editedData` that
// `importJobs:saveImportedRecipe` takes. Only the title, servings, ingredient lines and step text
// are edited; everything else the extraction found rides through untouched, so a saved import
// keeps its photo, source credit, timers, tips and nutrition.
import type { DraftLine, ImportDraft, ImportIssue } from "./types"

/** The extraction as review reads it (a loose object; unknown fields are kept and sent back). */
export interface Extraction {
	title?: string | null
	servings?: number | null
	ingredients?: string[] | null
	steps?: Array<string | { text?: string | null; [field: string]: unknown }> | null
	confidence?: {
		fields?: Record<string, unknown> | null
		ingredients?: number[] | null
		steps?: number[] | null
	} | null
	unresolved?: Array<{ kind: string; reason: string }> | null
	[field: string]: unknown
}

const stepText = (step: NonNullable<Extraction["steps"]>[number]) =>
	(typeof step === "string" ? step : (step.text ?? "")).trim()

/** A list's non-blank lines, each remembering its index in the extraction. */
const sourceLines = (texts: string[]): DraftLine[] =>
	texts.flatMap((text, from) => (text.trim() ? [{ text: text.trim(), from }] : []))

export function draftFromExtraction(extraction: Extraction): ImportDraft {
	return {
		title: (extraction.title ?? "").trim(),
		servings:
			typeof extraction.servings === "number" && extraction.servings > 0
				? Math.max(1, Math.round(extraction.servings))
				: null,
		ingredients: sourceLines(extraction.ingredients ?? []),
		steps: sourceLines((extraction.steps ?? []).map(stepText)),
	}
}

/** The lines Save keeps: trimmed, blank ones dropped, each still knowing where it came from. */
export const keptLines = (lines: DraftLine[]): DraftLine[] =>
	lines.flatMap((line) => (line.text.trim() ? [{ text: line.text.trim(), from: line.from }] : []))

/** Why Save is off, or null when it can save (a title, an ingredient and a step, as native). */
export function draftProblem(draft: ImportDraft): string | null {
	if (!draft.title.trim()) return "Give the recipe a title"
	if (keptLines(draft.ingredients).length === 0) return "Add at least one ingredient"
	if (keptLines(draft.steps).length === 0) return "Add at least one step"
	return null
}

/** What `save_import` carries: the edited text, and (from review) where each line came from. */
export interface ReviewEdit {
	title: string
	servings: number | null
	ingredients: string[]
	steps: string[]
	ingredientOrigins?: Array<number | null>
	stepOrigins?: Array<number | null>
}

/**
 * Where each edited line came from, as indexes into the extraction's list. Review says so; a
 * caller that doesn't (the agent) is matched by identical text, then by place when no line was
 * added or removed. An index is used once and only for a non-blank source line.
 */
export function lineOrigins(
	source: string[],
	edited: string[],
	given?: Array<number | null>,
): Array<number | null> {
	const used = new Set<number>()
	const take = (from: number | null | undefined) => {
		if (from == null || used.has(from) || !source[from]?.trim()) return null
		used.add(from)
		return from
	}
	if (given && given.length === edited.length) return given.map(take)
	const byText = edited.map((text) =>
		take(source.findIndex((line, index) => !used.has(index) && line.trim() === text.trim())),
	)
	const dense = sourceLines(source).map((line) => line.from as number)
	const sameCount = edited.length === dense.length
	return byText.map((from, index) => from ?? (sameCount ? take(dense[index]) : null))
}

/** True when the lines are the extraction's own, in place: none added, removed or moved. */
const inPlace = (origins: Array<number | null>, source: string[]) =>
	origins.length === sourceLines(source).length && origins.every((from, index) => from === index)

/** Blank lines dropped, with the origins review gave for them dropped alongside. */
function keptEdit(texts: string[], given?: Array<number | null>) {
	const aligned = given && given.length === texts.length ? given : undefined
	const kept = texts.flatMap((text, index) =>
		text.trim() ? [{ text: text.trim(), from: aligned?.[index] ?? null }] : [],
	)
	return { texts: kept.map((line) => line.text), given: aligned && kept.map((line) => line.from) }
}

/** Fields whose meaning is an index into `ingredients` or `steps`. */
const INDEXED_FIELDS = ["components", "componentUses", "implicitUses", "preparation"] as const

/**
 * The `editedData` to save. Edited text replaces the extraction's; a step keeps the tip, timers
 * and photo of the step it came from (never of the step that used to sit in its place). When a
 * line was added, removed or moved, the index-addressed graph (components, uses, preparation, step
 * ingredient uses) no longer lines up, so it is dropped rather than sent pointing at the wrong
 * rows, and the recipe saves as one to check (native does the same when its graph is not
 * trustworthy).
 */
export function editedData(extraction: Extraction, edit: ReviewEdit): Record<string, unknown> {
	const sourceIngredients = extraction.ingredients ?? []
	const sourceSteps = extraction.steps ?? []
	const sourceStepTexts = sourceSteps.map(stepText)
	const ingredients = keptEdit(edit.ingredients, edit.ingredientOrigins)
	const steps = keptEdit(edit.steps, edit.stepOrigins)
	const ingredientFrom = lineOrigins(sourceIngredients, ingredients.texts, ingredients.given)
	const stepFrom = lineOrigins(sourceStepTexts, steps.texts, steps.given)
	const graphHolds =
		inPlace(ingredientFrom, sourceIngredients) && inPlace(stepFrom, sourceStepTexts)
	const savedSteps = steps.texts.map((text, index) => {
		const from = stepFrom[index]
		const source = from == null ? undefined : sourceSteps[from]
		if (!source || typeof source === "string") return { text }
		const { ingredientUses, ...rest } = source
		return graphHolds && ingredientUses ? { ...rest, text, ingredientUses } : { ...rest, text }
	})
	const { servings: _servings, confidence: _confidence, ...rest } = extraction
	const data: Record<string, unknown> = {
		...rest,
		title: edit.title.trim(),
		ingredients: ingredients.texts,
		steps: savedSteps,
	}
	if (edit.servings !== null) data.servings = edit.servings
	if (!graphHolds) for (const field of INDEXED_FIELDS) delete data[field]
	for (const [key, value] of Object.entries(data)) if (value === null) delete data[key]
	return data
}

const GAP_COPY: Record<string, string> = {
	missing_quantities: "Some ingredients have no amount",
	missing_steps: "Some steps may be missing",
	missing_ingredients: "Some ingredients may be missing",
	missing_servings: "The source didn't say how many it serves",
	missing_times: "The source didn't say how long it takes",
}

/** What review asks the person to check, from the extraction's own doubts. */
export function reviewIssues(input: {
	extraction?: Extraction
	gaps?: Array<{ code: string; detail?: string | null }>
	readiness?: string
}): ImportIssue[] {
	const issues: ImportIssue[] = []
	const seen = new Set<string>()
	const add = (code: string, message: string) => {
		if (seen.has(code)) return
		seen.add(code)
		issues.push({ code, message })
	}
	const confidence = input.extraction?.confidence
	if (confidence?.fields && "title" in confidence.fields) add("title", "Check the title")
	if (confidence?.fields && "servings" in confidence.fields) add("servings", "Check the servings")
	if (confidence?.ingredients?.length)
		add("ingredients", "Check the highlighted ingredients against the source")
	if (confidence?.steps?.length) add("steps", "Check the highlighted steps against the source")
	for (const gap of input.gaps ?? []) {
		const copy = GAP_COPY[gap.code]
		if (copy) add(gap.code, copy)
	}
	for (const item of input.extraction?.unresolved ?? [])
		add(`unresolved_${item.kind}`, "Something in the source was unclear")
	if (input.readiness === "needs_review" && issues.length === 0)
		add("needs_review", "Give it a quick read before you cook it")
	return issues
}

/** Indexes the extraction itself was unsure of, so review can mark those rows. */
export function doubtfulRows(extraction: Extraction | undefined) {
	return {
		ingredients: new Set(extraction?.confidence?.ingredients ?? []),
		steps: new Set(extraction?.confidence?.steps ?? []),
	}
}
