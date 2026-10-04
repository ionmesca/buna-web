// The import review editor's rules (pure; native ImportDraft.swift): seed an editable draft from
// the extraction, say what review should flag, and build the `editedData` that
// `importJobs:saveImportedRecipe` takes. Only the title, servings, ingredient lines and step text
// are edited; everything else the extraction found rides through untouched, so a saved import
// keeps its photo, source credit, timers, tips and nutrition.
import type { ImportDraft, ImportIssue } from "./types"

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

export function draftFromExtraction(extraction: Extraction): ImportDraft {
	return {
		title: (extraction.title ?? "").trim(),
		servings:
			typeof extraction.servings === "number" && extraction.servings > 0
				? Math.max(1, Math.round(extraction.servings))
				: null,
		ingredients: (extraction.ingredients ?? []).map((line) => line.trim()).filter(Boolean),
		steps: (extraction.steps ?? []).map(stepText).filter(Boolean),
	}
}

const kept = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean)

/** Why Save is off, or null when the draft can be saved (a title, one ingredient, one step). */
export function draftProblem(draft: ImportDraft): string | null {
	if (!draft.title.trim()) return "Give the recipe a title"
	if (kept(draft.ingredients).length === 0) return "Add at least one ingredient"
	if (kept(draft.steps).length === 0) return "Add at least one step"
	return null
}

/** Fields whose meaning is an index into `ingredients` or `steps`. */
const INDEXED_FIELDS = ["components", "componentUses", "implicitUses", "preparation"] as const

/**
 * The `editedData` to save. Edited text replaces the extraction's; a step keeps its tip, timers
 * and photo when it is still at its place. When rows were added or removed, the index-addressed
 * graph (components, uses, preparation, step ingredient uses) no longer lines up, so it is dropped
 * rather than sent pointing at the wrong rows, and the recipe saves as one to check (native does
 * the same when its graph is not trustworthy).
 */
export function editedData(extraction: Extraction, draft: ImportDraft): Record<string, unknown> {
	const ingredients = kept(draft.ingredients)
	const stepTexts = kept(draft.steps)
	const original = draftFromExtraction(extraction)
	const sameShape =
		ingredients.length === original.ingredients.length && stepTexts.length === original.steps.length
	const sourceSteps = (extraction.steps ?? []).filter((step) => stepText(step) !== "")
	const steps = stepTexts.map((text, index) => {
		const source = sourceSteps[index]
		if (!source || typeof source === "string") return { text }
		const { ingredientUses, ...rest } = source
		return sameShape && ingredientUses ? { ...rest, text, ingredientUses } : { ...rest, text }
	})
	const { servings: _servings, confidence: _confidence, ...rest } = extraction
	const data: Record<string, unknown> = { ...rest, title: draft.title.trim(), ingredients, steps }
	if (draft.servings !== null) data.servings = draft.servings
	if (!sameShape) for (const field of INDEXED_FIELDS) delete data[field]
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
