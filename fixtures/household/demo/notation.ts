// A short way to write a recipe down, so the demo cookbook reads like one. An ingredient is a line
// ("250 g Red lentils, rinsed"; a leading "~" marks an amount Buna estimated), a line that
// starts with "# " names the part the next ones belong to (among the steps, too), a step names the
// ingredients it uses. `recipeBody` turns that into the row the backend stores: amounts and units apart,
// the ingredient's aisle and picture, and each step pointing at its ingredients by index.
import type { KitchenTool } from "../../../src/backend/schemas/kitchen-tools"
import { larder } from "./larder"

const UNITS: Record<string, { kind: string; system?: string }> = {
	g: { kind: "mass", system: "metric" },
	kg: { kind: "mass", system: "metric" },
	ml: { kind: "volume", system: "metric" },
	l: { kind: "volume", system: "metric" },
	cup: { kind: "volume", system: "us" },
	cups: { kind: "volume", system: "us" },
	lb: { kind: "mass", system: "us" },
	tbsp: { kind: "volume" },
	tsp: { kind: "volume" },
	tin: { kind: "count" },
	tins: { kind: "count" },
	bunch: { kind: "count" },
	cloves: { kind: "count" },
	slices: { kind: "count" },
	sheets: { kind: "count" },
	pinch: { kind: "count" },
	stick: { kind: "mass", system: "us" },
}

/** What one US unit is in the backend's canonical metric amount. */
const CANONICAL: Record<string, readonly [number, string]> = {
	cup: [240, "ml"],
	cups: [240, "ml"],
	lb: [454, "g"],
}

/** Grams in a cup of what the demo measures that way, as the backend reads it off its chart. */
const CUP_GRAMS: Record<string, number> = {
	"Plain flour": 120,
	Blueberries: 148,
	"Red lentils": 190,
	Sugar: 200,
	"Soured cream": 227,
}
const STICK_GRAMS = 113

const LINE = new RegExp(
	`^(~)?(?:([\\d.]+) (?:(${Object.keys(UNITS).join("|")}) )?)?([^,]+)(?:, (.+))?$`,
)

/** The rows of a list, each with the part it stands in ("# Sauce"). */
function ingredientRows(lines: readonly string[]) {
	let section: string | undefined
	return lines.flatMap((line) => {
		if (!line.startsWith("# ")) return [{ ...ingredientRow(line), ...(section ? { section } : {}) }]
		section = line.slice(2)
		return []
	})
}

export function ingredientRow(line: string) {
	const [, about, amountText, unit, label = line, notes] = LINE.exec(line) ?? []
	const amount = amountText === undefined ? undefined : Number(amountText)
	const canonical = unit ? CANONICAL[unit] : undefined
	const item = larder(label)
	return {
		raw: about ? line.slice(1) : line,
		name: label.toLowerCase(),
		displayName: label,
		amount,
		unit,
		unitKind: amount === undefined ? undefined : unit ? UNITS[unit]?.kind : "count",
		unitSystem: unit ? UNITS[unit]?.system : undefined,
		...(canonical && amount !== undefined
			? { amountCanonical: amount * canonical[0], unitCanonical: canonical[1] }
			: {}),
		...(unit === "stick" && amount !== undefined
			? { weight: { grams: amount * STICK_GRAMS } }
			: {}),
		...(/^cups?$/.test(unit ?? "") && amount !== undefined && CUP_GRAMS[label]
			? { weight: { grams: amount * CUP_GRAMS[label] } }
			: {}),
		notes,
		category: item.aisle,
		imageUrl: item.imageUrl,
		...(about ? { amountEstimated: true } : {}),
	}
}

export interface StepNote {
	text: string
	/** The ingredients this step uses, by label. */
	uses?: readonly string[]
	/** Timers as [label, minutes]. */
	timers?: ReadonlyArray<readonly [string, number]>
	equipment?: string[]
	tip?: string
}

export interface RecipeNote {
	serves?: number
	description?: string
	/** What it contains, and what it may contain; a recipe without one says nothing. */
	allergens?: { contains: string[]; mayContain: string[] }
	/** Prep and cook minutes. */
	times?: readonly [number, number]
	skill?: "easy" | "medium" | "hard"
	cuisine?: string
	/** A picture in photos/dishes; a recipe without one wears its plate. */
	photo?: string
	/** kcal, protein, carbs and fat, per serving. */
	nutrition?: readonly [number, number, number, number]
	ingredients: readonly string[]
	steps: ReadonlyArray<StepNote | string>
	tips?: string[]
	/** The tins, pans and machines its steps name, as the backend reads them off. */
	kitchenTools?: KitchenTool[]
	source?: { url?: string; label?: string; platform?: string; authorHandle?: string }
	importReadiness?: "needs_review" | "cook_ready"
	importNotice?:
		| "steps_written"
		| "method_missing"
		| "amounts_estimated"
		| "steps_and_amounts_written"
}

/** The stored fields of a written-down recipe; a step naming an ingredient it lacks throws. */
export function recipeBody(title: string, note: RecipeNote) {
	const ingredients = ingredientRows(note.ingredients)
	// A food that stands in several parts is the one in the step's own.
	const indexOf = (label: string, part?: string) => {
		const lines = ingredients.map((row, index) => ({ ...row, index }))
		const same = lines.filter((row) => row.displayName === label)
		const index = (same.find((row) => row.section === part) ?? same[0])?.index ?? -1
		if (index < 0) throw new Error(`${title}: no ingredient called ${label}`)
		return index
	}
	let section: string | undefined
	const method = note.steps.flatMap((step) => {
		if (typeof step !== "string") return [{ ...step, section }]
		if (!step.startsWith("# ")) return [{ text: step, section }]
		section = step.slice(2)
		return []
	})
	const steps = method.map((step: StepNote & { section?: string }, at) => {
		const { text, uses, timers, equipment, tip, section } = step
		return {
			text,
			...(section ? { section } : {}),
			ingredientIndices: (uses ?? []).map((label) => indexOf(label, section)),
			timers: (timers ?? []).map(([label, durationMinutes], i) => ({
				id: `step-${at}-${i}`,
				label,
				durationMinutes,
			})),
			equipment,
			tip,
		}
	})
	const [prep, cook] = note.times ?? []
	const [calories, proteinG, carbsG, fatG] = note.nutrition ?? []
	const { url, label, platform, authorHandle } = note.source ?? {}
	return {
		ingredients,
		steps,
		tips: note.tips ?? [],
		...(note.kitchenTools ? { kitchenTools: note.kitchenTools } : {}),
		description: note.description,
		allergens: note.allergens,
		servings: note.serves,
		...(prep !== undefined && cook !== undefined
			? { times: { prep, cook, total: prep + cook } }
			: {}),
		...(note.skill ? { skillLevel: { level: note.skill } } : {}),
		...(note.cuisine ? { cuisine: note.cuisine } : {}),
		...(note.nutrition
			? {
					nutritionSummary: {
						perServing: { calories, proteinG, carbsG, fatG },
						confidence: "medium",
						source: "computed",
					},
				}
			: {}),
		...(note.source ? { source: { url, label }, sourceMeta: { platform, authorHandle } } : {}),
		importReadiness: note.importReadiness,
		...(note.importNotice ? { importNotice: { kind: note.importNotice } } : {}),
	}
}
