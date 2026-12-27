// One ingredient line as a cook writes it ("1½ tsp salt", "2–3 garlic cloves, crushed", "2 x 400 g
// tins chopped tomatoes"), read into the amount, unit, name and notes the app scales and shops by.
// "~" in front marks an amount the agent estimated.
import { aisleFor } from "./aisle"

/** What an agent may say outright instead of leaving it to the line. */
export interface IngredientInput {
	line: string
	name?: string
	amount?: number
	amountRange?: { min: number; max: number }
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
	"⅖": "2/5",
	"⅗": "3/5",
	"⅘": "4/5",
	"⅙": "1/6",
	"⅚": "5/6",
	"⅛": "1/8",
	"⅜": "3/8",
	"⅝": "5/8",
	"⅞": "7/8",
}

const METRIC = { g: "mass", kg: "mass", ml: "volume", l: "volume" }
const US = {
	oz: "mass",
	lb: "mass",
	cup: "volume",
	"fl oz": "volume",
	pint: "volume",
	quart: "volume",
}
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

/** "2 cm ginger": a length to cut, counted as it is written. */
const LENGTHS = ["cm", "inch"]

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
	tbs: "tbsp",
	tbsps: "tbsp",
	tsps: "tsp",
	pints: "pint",
	quarts: "quart",
	inches: "inch",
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
for (const unit of [...Object.keys({ ...METRIC, ...US, ...SPOONS }), ...COUNTED, ...LENGTHS]) {
	UNITS.set(unit, unit)
	if (unit === "cup" || COUNTED.includes(unit)) UNITS.set(`${unit}s`, unit)
}
for (const [word, unit] of Object.entries(ALSO)) UNITS.set(word, unit)

const NUMBER = String.raw`(?:\d+(?:[.,]\d+)? \d+/\d+|\d+/\d+|\d+(?:[.,]\d+)?)`
const UNIT = `(?:${[...UNITS.keys()].sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}])`
const WEIGHT = `(${NUMBER}) ?(g|kg|ml|l|oz)(?![\\p{L}])\\.?`
const CONTAINER = "(tin|can|jar|packet)s?(?![\\p{L}])"
const pattern = (source: string) => new RegExp(`^${source}$`, "iu")
/** "2 x 400 g tins chickpeas": two tins; without a container, the weight in all. */
const PACKS = pattern(
	`(${NUMBER}) ?[x×] ?${WEIGHT}(?: ?\\([^)]*\\))? ?(?:${CONTAINER})? ?(?:of )?(.+)`,
)
/** "400 g tin tomatoes": one tin. */
const ONE_PACK = pattern(`${WEIGHT} ?${CONTAINER} ?(?:of )?(.+)`)
const NOTE = "(?:\\(([^)]*)\\) ?)?"
const SIZE = "(?:(?:heaped|heaping|level|scant|rounded|generous|large|small|medium|big) )?"
const AMOUNT = pattern(
	`(${NUMBER})(?: ?(?:-|–|to) ?(${NUMBER}))? ?${NOTE}(?:${SIZE}(${UNIT})\\.? ?)?${NOTE}(?:pieces? )?(?:of )?(.+)`,
)
/** What's left when the amount was only half read ("1 cup plus 2 tbsp", "70% chocolate"). */
const HALF_READ = /^(?:[^\p{L}("'“‘]|plus\b|and\b)/iu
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
	const single = ONE_PACK.exec(text)
	if (single)
		return {
			amount: 1,
			unit: single[3].toLowerCase(),
			notes: `${single[1]} ${single[2]}`,
			rest: single[4],
		}
	const one = ONE.exec(text)
	if (one) return { amount: 1, unit: one[1].toLowerCase(), rest: one[2] }
	const found = AMOUNT.exec(text)
	if (!found) return { rest: text }
	const [, low, high, before, unit, after, rest] = found
	const amount = value(low)
	// Better no amount, and the whole line as written, than a wrong one to scale.
	if (!Number.isFinite(amount) || amount <= 0 || HALF_READ.test(rest)) return { rest: text }
	const max = high ? value(high) : 0
	return {
		amount,
		range: max > amount ? { min: amount, max } : undefined,
		unit: unit ? UNITS.get(unit.toLowerCase()) : undefined,
		notes: [before, after].filter(Boolean).join(", ") || undefined,
		rest,
	}
}

/** One spelling for the ways an amount is typed: "1½", "1⁄2", "1,000 g", "300 g-400 g", "400g/14oz". */
function plain(line: string): string {
	return line
		.replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (glyph) => ` ${GLYPHS[glyph]}`)
		.replace(/⁄/g, "/")
		.replace(/^(\d{1,3}),(\d{3})(?!\d)/, "$1$2")
		.replace(/^([\d.,]+) ?(g|kg|ml|l|oz|lb) ?(?:-|–|to) ?([\d.,]+) ?\2\b/i, "$1-$3 $2")
		.replace(/^([\d.,]+ ?(?:g|kg|ml|l)) ?\/ ?[\d.,/ ]+(?:fl )?(?:oz|lb|pints?)\b/i, "$1")
		.replace(/\s+/g, " ")
		.trim()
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

/** A unit said outright, in the spelling the app knows; one it doesn't know stays as said. */
const unitSaid = (unit: string | undefined) => {
	const word = unit?.trim()
	return word ? (UNITS.get(word.toLowerCase()) ?? word) : undefined
}

export function ingredientRow(input: string | IngredientInput) {
	const said: IngredientInput = typeof input === "string" ? { line: input } : input
	const line = String(said?.line ?? "").trim()
	const about = line.startsWith("~")
	const raw = about ? line.slice(1).trim() : line
	const own = typeof said.amount === "number" && said.amount > 0
	const read = readAmount(plain(raw))
	const { amount, range, unit } = own
		? { amount: said.amount, range: said.amountRange, unit: unitSaid(said.unit) }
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
