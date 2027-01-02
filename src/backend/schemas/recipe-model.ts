// The recipe as the Read page, Cook and Done read it: what `recipeSchema` (recipe.ts) makes of a
// `recipes` row. Shapes follow native RecipeDetail.swift.
import type { KitchenTool } from "./kitchen-tools"

export type ImportReadiness = "extracted" | "needs_review" | "cook_ready"

/** What an import did beyond reading its source, said once on the recipe it saved (native
 *  RecipeImportNotice): it wrote the steps, the source had no method, or it estimated amounts. */
export type ImportNotice =
	| "steps_written"
	| "method_missing"
	| "amounts_estimated"
	| "steps_and_amounts_written"

export interface RecipeIngredient {
	/** 0-based; what steps point at. */
	index: number
	/** As stored (often a taxonomy slug); the shopping dedup key. */
	name: string
	/** What to show: the resolved display name, else the humanized name. */
	label: string
	/** The part of the dish it is for ("For the dough"), when the recipe is written in parts. */
	section?: string
	notes?: string
	amount?: number
	unit?: string
	imageUrl?: string
	category?: string
	ingredientId?: string
	unitNormalized?: string
	unitKind?: string
	unitSystem?: string
	amountCanonical?: number
	unitCanonical?: string
	/** Buna estimated this amount; the source did not state it. The page says "about". */
	amountEstimated?: boolean
	/** What a cup, a stick or a pack of it weighs; `about` when it is a pack's usual size. */
	weight?: { grams: number; about?: boolean }
}

export interface RecipeTimer {
	id: string
	/** What it times: "Simmer the sauce". */
	label: string
	minutes: number
	/** Where a stated range starts. */
	fromMinutes?: number
}

export interface RecipeStep {
	index: number
	text: string
	/** The timers Cook offers for this step (`offersTime`). */
	timers: RecipeTimer[]
	ingredientIndices: number[]
	equipment: string[]
	tip?: string
	imageUrl?: string
}

export interface Nutrition {
	calories?: number
	proteinG?: number
	carbsG?: number
	fatG?: number
	saturatedFatG?: number
	fiberG?: number
	sugarG?: number
	sodiumMg?: number
	source: "imported" | "computed" | "other"
	confidence: "high" | "medium" | "low" | "none"
}

export interface RecipeSource {
	url?: string
	label?: string
	platform?: string
	authorHandle?: string
	embedUrl?: string
}

/** The recipe catalog's own allergen list. Missing on a recipe means nobody looked, never "none". */
export interface Allergens {
	contains: string[]
	mayContain: string[]
	note?: string
}

export interface Recipe {
	id: string
	slug?: string
	title: string
	/** What the dish is, in a line or two. */
	description?: string
	/** The photo to show, sized for a screen when the backend made a copy of the current photo. */
	imageUrl?: string
	/** The picture is drawn from the ingredients, because the recipe has no photo. */
	drawn?: boolean
	cuisine?: string
	times: { prep?: number; cook?: number; total?: number }
	/** At least 1; 1 when the source gave none (`hasSourceServings` false). */
	servings: number
	hasSourceServings: boolean
	importReadiness?: ImportReadiness
	/** The import's open notice; absent once closed, or for a kind this app does not know. */
	importNotice?: ImportNotice
	nutrition?: Nutrition
	ingredients: RecipeIngredient[]
	steps: RecipeStep[]
	/** The tins, pans and machines the steps name. */
	tools: KitchenTool[]
	/** The preparation graph as stored, only when it is usable (available, valid, not stale). */
	preparation?: Record<string, unknown>
	allergens?: Allergens
	tips: string[]
	source?: RecipeSource
	timesMade: number
	lastMadeAt?: number
	feedback: { up: number; down: number }
	/** Set when the recipe is archived. */
	archivedAt?: number
}
