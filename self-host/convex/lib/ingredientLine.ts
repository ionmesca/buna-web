// One ingredient line as a cook writes it ("1½ tsp salt", "2–3 garlic cloves, crushed", "2 x 400 g
// tins chopped tomatoes"), read into the amount, unit, name and notes the app scales and shops by.
// "~" in front marks an amount the agent estimated.
import { aisleFor } from "./aisle"

/** What an agent may say outright instead of leaving it to the line. */
export interface IngredientInput {
	line: string
	name?: string
	amount?: number
	unit?: string
	notes?: string
}

const GLYPHS: Record<string, string> = {
	"½": "1/2",
	"⅓": "1/3",
	"⅔": "2/3",
	"¼": "1/4",
	"¾": "3/4",
	"⅕": "1/5",
	"⅛": "1/8",
	"⅜": "3/8",
	"⅝": "5/8",
	"⅞": "7/8",
}

const METRIC = { g: "mass", kg: "mass", ml: "volume", l: "volume" }
const US = { oz: "mass", lb: "mass", cup: "volume" }
const SPOONS = { tsp: "volume", tbsp: "volume" }
const COUNTED =
	"tin can jar packet bunch clove slice pinch handful sprig stalk stick head leaf knob".split(" ")

const PLURALS: Record<string, string> = {
	bunch: "bunches",
	leaf: "leaves",
	pinch: "pinches",
}

/** Bought off the shelf whatever is inside. */
const TINNED = new Set(["tin", "can", "jar"])

/** Other ways to write a unit; plurals of the units themselves are added below. */
const ALSO: Record<string, string> = {
	gram: "g",
	grams: "g",
	litre: "l",
	litres: "l",
	liter: "l",
	liters: "l",
	teaspoon: "tsp",
	teaspoons: "tsp",
	tablespoon: "tbsp",
	tablespoons: "tbsp",
	ounce: "oz",
	ounces: "oz",
	pound: "lb",
	pounds: "lb",
	lbs: "lb",
	bunches: "bunch",
	leaves: "leaf",
	pinches: "pinch",
}

const UNITS = new Map<string, string>()
for (const unit of [...Object.keys({ ...METRIC, ...US, ...SPOONS }), ...COUNTED]) {
	UNITS.set(unit, unit)
	if (unit === "cup" || COUNTED.includes(unit)) UNITS.set(`${unit}s`, unit)
}
for (const [word, unit] of Object.entries(ALSO)) UNITS.set(word, unit)

const NUMBER = String.raw`(?:\d+(?:[.,]\d+)? \d+/\d+|\d+/\d+|\d+(?:[.,]\d+)?)`
const UNIT = `(?:${[...UNITS.keys()].sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}])`
/** "2 x 400 g tins chickpeas": two tins; without a container, the weight in all. */
const PACKS = new RegExp(
	`^(${NUMBER}) ?[x×] ?(${NUMBER}) ?(g|kg|ml|l|oz)\\b\\.?(?: ?\\([^)]*\\))? ?(?:(tin|can|jar|packet)s?\\b)? ?(?:of )?(.+)$`,
	"iu",
)
const AMOUNT = new RegExp(
	`^(${NUMBER})(?: ?(?:-|–|to) ?(${NUMBER}))? ?(?:(${UNIT})\\.? ?)?(?:\\(([^)]*)\\) ?)?(?:of )?(.+)$`,
	"iu",
)
/** "a pinch of salt", "handful basil": one of it. */
const ONE = /^(?:an? )?(pinch|handful|bunch|knob) (?:of )?(.+)$/i

function value(text: string): number {
	return text
		.replace(",", ".")
		.split(" ")
		.reduce((sum, part) => {
			const [top, bottom] = part.split("/").map(Number)
			return sum + (bottom ? top / bottom : top)
		}, 0)
}

interface Read {
	amount?: number
	range?: { min: number; max: number }
	unit?: string
	notes?: string
	rest: string
}

function readAmount(text: string): Read {
	const packs = PACKS.exec(text)
	if (packs) {
		const [, count, size, sizeUnit, container, rest] = packs
		if (container)
			return {
				amount: value(count),
				unit: container.toLowerCase(),
				notes: `${size} ${sizeUnit} each`,
				rest,
			}
		return { amount: value(count) * value(size), unit: sizeUnit.toLowerCase(), rest }
	}
	const one = ONE.exec(text)
	if (one) return { amount: 1, unit: one[1].toLowerCase(), rest: one[2] }
	const found = AMOUNT.exec(text)
	if (!found) return { rest: text }
	const amount = value(found[1])
	if (!Number.isFinite(amount) || amount <= 0) return { rest: text }
	const max = found[2] ? value(found[2]) : 0
	return {
		amount,
		range: max > amount ? { min: amount, max } : undefined,
		unit: found[3] ? UNITS.get(found[3].toLowerCase()) : undefined,
		notes: found[4],
		rest: found[5],
	}
}

/** Name and notes, parted at the first comma outside brackets. */
function nameAndNotes(text: string): [string, string | undefined] {
	let depth = 0
	for (let at = 0; at < text.length; at++) {
		if (text[at] === "(") depth++
		else if (text[at] === ")") depth--
		else if (text[at] === "," && depth <= 0)
			return [text.slice(0, at).trim(), text.slice(at + 1).trim() || undefined]
	}
	return [text.trim(), undefined]
}

/** "7 cloves", "2 tins": counted units read as a cook says them; measures (g, tbsp) stay as they are. */
const pluralOf = (unit: string) => (COUNTED.includes(unit) ? (PLURALS[unit] ?? `${unit}s`) : unit)

function kindOf(unit: string | undefined) {
	if (!unit) return { unitKind: "count", unitSystem: undefined }
	if (unit in METRIC) return { unitKind: METRIC[unit as keyof typeof METRIC], unitSystem: "metric" }
	if (unit in US) return { unitKind: US[unit as keyof typeof US], unitSystem: "us" }
	return { unitKind: unit in SPOONS ? "volume" : "count", unitSystem: undefined }
}

export function ingredientRow(input: string | IngredientInput) {
	const said: IngredientInput = typeof input === "string" ? { line: input } : input
	const line = String(said?.line ?? "").trim()
	const about = line.startsWith("~")
	const raw = about ? line.slice(1).trim() : line
	const plainText = raw
		.replace(/[½⅓⅔¼¾⅕⅛⅜⅝⅞]/g, (glyph) => ` ${GLYPHS[glyph]}`)
		.replace(/\s+/g, " ")
		.trim()
	const own = typeof said.amount === "number" && said.amount > 0
	const read = readAmount(plainText)
	const { amount, range, unit } = own
		? { amount: said.amount, range: undefined, unit: said.unit?.trim() || undefined }
		: read
	const [readName, readNotes] = nameAndNotes(read.rest)
	const name = said.name?.trim() || readName
	return {
		raw,
		name: name.toLowerCase(),
		displayName: name.charAt(0).toUpperCase() + name.slice(1),
		amount,
		...(range ? { amountRange: range } : {}),
		unit: unit && amount && amount > 1 ? pluralOf(unit) : unit,
		...(amount === undefined ? { unitKind: undefined, unitSystem: undefined } : kindOf(unit)),
		notes: said.notes?.trim() || [read.notes, readNotes].filter(Boolean).join(", ") || undefined,
		category: unit && TINNED.has(unit) ? "pantry" : aisleFor(name),
		...(about ? { amountEstimated: true } : {}),
	}
}
