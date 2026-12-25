// The recipe editor's draft (native RecipeEditModel.swift), pure: the editable text seeded from the
// stored recipe, and the partial `recipes:update` patch a save sends, holding only what changed.
//
// A sent ingredients or steps array replaces the stored one whole, so the patch is built from the
// stored rows, never from the text alone. A row the person left alone goes back exactly as stored;
// an edited one changes only what they touched:
//   - `raw`, the author's source line, is evidence and goes back on every existing row unchanged;
//     only a row born in the editor gets one, made from its own text;
//   - an edited name drops the taxonomy link (id, category, photo), since a stale link would send
//     the cook to buy the wrong food; the backend links the typed name again;
//   - an edited amount sends the typed quantity and unit, dropping the stored range and the
//     normalised and canonical measure worked out from the old one;
//   - steps keep their timers, links, equipment, tip and photo with only the text swapped, and a
//     step's links to ingredients follow those rows when one above them is removed. A link to a
//     removed ingredient is dropped rather than left pointing at the next food down.
import type { IngredientWrite, RecipeEditSource, StepWrite } from "@/backend/schemas/recipe-edit"
import { formatQuantity } from "@/domains/measure"

export interface IngredientRow {
	key: string
	name: string
	amount: string
	note: string
	/** The stored row it was seeded from; absent for a row added in the editor. */
	from?: number
}

export interface LineRow {
	key: string
	text: string
	from?: number
}

export interface RecipeDraft {
	title: string
	/** As typed; empty when the source gave none. */
	servings: string
	ingredients: IngredientRow[]
	steps: LineRow[]
	tips: LineRow[]
}

export interface RecipePatch {
	id: string
	title?: string
	servings?: number
	ingredients?: IngredientWrite[]
	steps?: StepWrite[]
	tips?: string[]
}

let counter = 0
/** A stable key for a row while it is edited (rows move as others are removed). */
export const rowKey = () => `row-${++counter}`

export const MAX_SERVINGS = 100

/** The one amount field's text: "800 g", "½ tsp", "2–3 cloves", "a pinch". */
export function seedAmount(write: IngredientWrite): string {
	const unit = write.unit?.trim()
	const range = write.amountRange
	const number =
		range && range.max > range.min
			? `${formatQuantity(range.min)}–${formatQuantity(range.max)}`
			: write.amount === undefined
				? undefined
				: formatQuantity(write.amount)
	if (number === undefined) return unit ?? ""
	return unit ? `${number} ${unit}` : number
}

const seedNote = (write: IngredientWrite) => write.notes?.trim() ?? ""

export function draftFrom(source: RecipeEditSource): RecipeDraft {
	return {
		title: source.title,
		servings: source.servings === undefined ? "" : String(source.servings),
		ingredients: source.ingredients.map((row, from) => ({
			key: rowKey(),
			name: row.label,
			amount: seedAmount(row.write),
			note: seedNote(row.write),
			from,
		})),
		steps: source.steps.map((step, from) => ({ key: rowKey(), text: step.text, from })),
		tips: source.tips.map((text, from) => ({ key: rowKey(), text, from })),
	}
}

const VULGAR: Record<string, number> = {
	"½": 1 / 2,
	"⅓": 1 / 3,
	"⅔": 2 / 3,
	"¼": 1 / 4,
	"¾": 3 / 4,
	"⅛": 1 / 8,
	"⅜": 3 / 8,
	"⅝": 5 / 8,
	"⅞": 7 / 8,
	"⅕": 1 / 5,
	"⅖": 2 / 5,
	"⅗": 3 / 5,
	"⅘": 4 / 5,
}
const GLYPHS = Object.keys(VULGAR).join("")
const PART = `(?:\\d+(?:[.,]\\d+)?(?:\\s*[${GLYPHS}]|\\s+\\d+/\\d+)?|\\d+/\\d+|[${GLYPHS}])`
const LEADING = new RegExp(`^(${PART})(?:\\s*(?:-|–|to)\\s*(${PART}))?\\s*(.*)$`)

/** "1½", "1 1/2", "3/4", "0,5", "½" as a number. */
function quantity(token: string): number | undefined {
	let total = 0
	for (const part of token.trim().split(/\s+|(?=[^\d.,/])/)) {
		if (!part) continue
		if (part in VULGAR) total += VULGAR[part] ?? 0
		else if (part.includes("/")) {
			const [top, bottom] = part.split("/").map(Number)
			if (!top || !bottom) return undefined
			total += top / bottom
		} else {
			const value = Number(part.replace(",", "."))
			if (!Number.isFinite(value)) return undefined
			total += value
		}
	}
	return total > 0 ? total : undefined
}

/** The typed amount as the backend stores it; a text with no leading number is all unit ("a pinch"). */
export function parseAmount(
	text: string,
): Pick<IngredientWrite, "amount" | "amountRange" | "unit"> {
	const trimmed = text.trim()
	if (!trimmed) return {}
	const match = LEADING.exec(trimmed)
	const amount = match?.[1] ? quantity(match[1]) : undefined
	if (!match || amount === undefined) return { unit: trimmed }
	const upper = match[2] ? quantity(match[2]) : undefined
	const unit = match[3]?.trim()
	return {
		amount,
		...(upper !== undefined && upper > amount ? { amountRange: { min: amount, max: upper } } : {}),
		...(unit ? { unit } : {}),
	}
}

const MEASURE_KEYS = [
	"amount",
	"amountRange",
	"unit",
	"unitNormalized",
	"unitKind",
	"unitSystem",
	"amountCanonical",
	"unitCanonical",
] as const
const LINK_KEYS = ["ingredientId", "category", "imageUrl"] as const

function without<T extends object>(value: T, keys: readonly string[]): T {
	return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key))) as T
}

function ingredientWrite(row: IngredientRow, source: RecipeEditSource): IngredientWrite {
	const name = row.name.trim()
	const note = row.note.trim()
	const stored = row.from === undefined ? undefined : source.ingredients[row.from]
	if (!stored) {
		const amount = parseAmount(row.amount)
		const line = [row.amount.trim(), name].filter(Boolean).join(" ")
		return { raw: line, name, ...amount, ...(note ? { notes: note } : {}) }
	}
	let out: IngredientWrite = { ...stored.write }
	if (name !== stored.label.trim()) out = { ...without(out, LINK_KEYS), name }
	if (row.amount.trim() !== seedAmount(stored.write))
		out = { ...without(out, MEASURE_KEYS), ...parseAmount(row.amount) }
	if (note !== seedNote(stored.write)) {
		out = without(out, ["notes"])
		if (note) out.notes = note
	}
	return out
}

const kept = <T extends { text: string }>(rows: T[]) =>
	rows.map((row) => ({ ...row, text: row.text.trim() })).filter((row) => row.text.length > 0)

const filled = (text: string) => text.trim().length > 0

/** Only a row with nothing in it is left out. */
const keptIngredients = (draft: RecipeDraft) =>
	draft.ingredients.filter((row) => [row.name, row.amount, row.note].some(filled))

/** An amount or a note with no food to go with: the row waits for its name, and so does Save. */
export const isUnnamed = (row: IngredientRow) =>
	!filled(row.name) && (filled(row.amount) || filled(row.note))

/** Where each stored ingredient sits after the edit, by its stored index; a removed one has none. */
function ingredientMoves(source: RecipeEditSource, draft: RecipeDraft) {
	const moves = new Map<number, number>()
	keptIngredients(draft).forEach((row, position) => {
		if (row.from !== undefined) moves.set(row.from, position)
	})
	const moved =
		moves.size !== source.ingredients.length ||
		[...moves].some(([from, position]) => from !== position)
	return { moves, moved }
}

function ingredientsChanged(source: RecipeEditSource, draft: RecipeDraft) {
	const rows = keptIngredients(draft)
	if (rows.length !== source.ingredients.length) return true
	return rows.some((row, index) => {
		const stored = source.ingredients[index]
		return (
			!stored ||
			row.from !== index ||
			row.name.trim() !== stored.label.trim() ||
			row.amount.trim() !== seedAmount(stored.write) ||
			row.note.trim() !== seedNote(stored.write)
		)
	})
}

function stepWrites(source: RecipeEditSource, draft: RecipeDraft, moves: Map<number, number>) {
	return kept(draft.steps).map((row): StepWrite => {
		const stored = row.from === undefined ? undefined : source.steps[row.from]
		if (!stored) return { text: row.text }
		const links = (stored.ingredientIndices ?? []).flatMap((index) => {
			const position = moves.get(index)
			return position === undefined ? [] : [position]
		})
		const { ingredientIndices: _links, ...rest } = stored
		return { ...rest, text: row.text, ...(links.length > 0 ? { ingredientIndices: links } : {}) }
	})
}

const sameList = (a: string[], b: string[]) =>
	a.length === b.length && a.every((value, index) => value === b[index])

/** The servings typed, when they are a usable count. */
function servingsOf(text: string): number | undefined {
	const value = Number(text.trim())
	return Number.isInteger(value) && value >= 1 && value <= MAX_SERVINGS ? value : undefined
}

/** What stops a save, in the person's words; undefined when the draft can be saved. */
export function draftProblem(draft: RecipeDraft): string | undefined {
	if (!draft.title.trim()) return "Give the recipe a title"
	if (draft.servings.trim() && servingsOf(draft.servings) === undefined)
		return `Serves takes a whole number from 1 to ${MAX_SERVINGS}`
	return undefined
}

/** The partial update a save sends, or null when nothing changed. */
export function recipePatch(source: RecipeEditSource, draft: RecipeDraft): RecipePatch | null {
	const patch: RecipePatch = { id: source.id }
	const title = draft.title.trim()
	if (title && title !== source.title) patch.title = title
	const servings = servingsOf(draft.servings)
	if (servings !== undefined && servings !== source.servings) patch.servings = servings
	const { moves, moved } = ingredientMoves(source, draft)
	if (ingredientsChanged(source, draft))
		patch.ingredients = keptIngredients(draft).map((row) => ingredientWrite(row, source))
	// A step write also goes out when ingredient rows moved: the links live on the steps. Never on a
	// plain amount or name edit, which moves nothing.
	const storedSteps = kept(source.steps)
	const draftSteps = kept(draft.steps)
	const stepsEdited = !sameList(
		draftSteps.map((row) => row.text),
		storedSteps.map((row) => row.text),
	)
	if (stepsEdited || moved) patch.steps = stepWrites(source, draft, moves)
	const tips = kept(draft.tips).map((row) => row.text)
	if (
		!sameList(
			tips,
			kept(source.tips.map((text) => ({ text }))).map((row) => row.text),
		)
	)
		patch.tips = tips
	return Object.keys(patch).length > 1 ? patch : null
}
