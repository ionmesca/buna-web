// The recipe format people's own agents write (self-host/AGENTS-RECIPES.md), turned into the row the
// app stores. Kept short on purpose: an ingredient is one line such as "250 g red lentils, rinsed"
// ("~" in front marks an amount the agent estimated), and a step may name the ingredients it uses.
import { fakeDomainError } from "../../../src/backend/fake/domain-error"

export interface StepInput {
	text: string
	/** Ingredients this step uses: by their name as written in the ingredient line, or by their
	 *  place in the list, counted from 0. */
	uses?: Array<string | number>
	/** A timer for this step, in minutes, when the step states one. */
	minutes?: number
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
	ingredients: Array<string | { line: string }>
	steps: Array<string | StepInput>
	tips?: string[]
	source?: { url?: string; label?: string }
	imageUrl?: string
	/** Per serving. */
	nutrition?: { calories?: number; proteinG?: number; carbsG?: number; fatG?: number }
}

const UNITS: Record<string, { kind: string; system?: string }> = {
	g: { kind: "mass", system: "metric" },
	kg: { kind: "mass", system: "metric" },
	ml: { kind: "volume", system: "metric" },
	l: { kind: "volume", system: "metric" },
	oz: { kind: "mass", system: "us" },
	lb: { kind: "mass", system: "us" },
	cup: { kind: "volume", system: "us" },
	cups: { kind: "volume", system: "us" },
	tbsp: { kind: "volume" },
	tsp: { kind: "volume" },
	tin: { kind: "count" },
	tins: { kind: "count" },
	can: { kind: "count" },
	cans: { kind: "count" },
	bunch: { kind: "count" },
	clove: { kind: "count" },
	cloves: { kind: "count" },
	slice: { kind: "count" },
	slices: { kind: "count" },
	pinch: { kind: "count" },
	handful: { kind: "count" },
}

const AMOUNT = String.raw`(\d+(?:[.,]\d+)?(?: \d+/\d+)?|\d+/\d+)`
const LINE = new RegExp(
	`^(~)?\\s*(?:${AMOUNT}\\s*(?:(${Object.keys(UNITS).join("|")})\\b\\.?\\s*)?)?([^,]+)(?:,\\s*(.+))?$`,
	"i",
)

function amountOf(text: string): number {
	return text
		.replace(",", ".")
		.split(" ")
		.reduce((sum, part) => {
			const [top, bottom] = part.split("/")
			return sum + (bottom ? Number(top) / Number(bottom) : Number(top))
		}, 0)
}

export function ingredientRow(line: string) {
	const trimmed = line.trim()
	const [, about, amountText, unitText, label = trimmed, notes] = LINE.exec(trimmed) ?? []
	const amount = amountText === undefined ? undefined : amountOf(amountText)
	const unit = unitText?.toLowerCase()
	const name = label.trim()
	return {
		raw: about ? trimmed.slice(1).trim() : trimmed,
		name: name.toLowerCase(),
		displayName: name.charAt(0).toUpperCase() + name.slice(1),
		amount,
		unit,
		unitKind: amount === undefined ? undefined : unit ? UNITS[unit]?.kind : "count",
		unitSystem: unit ? UNITS[unit]?.system : undefined,
		notes: notes?.trim(),
		...(about ? { amountEstimated: true } : {}),
	}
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
	const ingredients = input.ingredients.map((item) =>
		ingredientRow(typeof item === "string" ? item : String(item?.line ?? "")),
	)
	const indexOf = (use: string | number) => {
		if (typeof use === "number")
			return Number.isInteger(use) && use >= 0 && use < ingredients.length ? use : -1
		const wanted = String(use).trim().toLowerCase()
		const exact = ingredients.findIndex((row) => row.name === wanted)
		return exact >= 0 ? exact : ingredients.findIndex((row) => row.name.includes(wanted))
	}
	const steps = input.steps.map((step, at) => {
		const { text, uses, minutes, tip } = typeof step === "string" ? { text: step } : step
		if (typeof text !== "string" || !text.trim()) throw bad(`Step ${at + 1} has no text.`)
		const time = positive(minutes)
		return {
			text: text.trim(),
			ingredientIndices: (uses ?? []).map(indexOf).filter((index) => index >= 0),
			timers: time
				? [{ id: `step-${at}-0`, label: text.trim().slice(0, 40), durationMinutes: time }]
				: [],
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
