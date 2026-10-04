// Measure rules (pure): the conversion table, kitchen fractions and the two amount readings, one for
// a recipe's ingredient and one for a Shopping line. Mirrors native `UnitConversion.swift`,
// `RecipeAmount` and `RecipeIngredient.amountText` (RecipeDetail.swift) exactly, so a recipe reads
// the same amount on the web as on the phone.

/** The household's measurement preference (`households.measurementSystem`). */
export type UnitSystem = "metric" | "us"

/** What this device reads amounts in: the recipe's own units, or converted to a system. */
export type UnitsLens = "original" | UnitSystem

interface Pair {
	amount: number
	unit: string
}

const clean = (unit: string | undefined) => (unit ?? "").trim()
const fold = (unit: string) => unit.trim().toLowerCase()

// Maps, not plain objects: a unit is free text from an import, and "constructor" or "__proto__"
// must read as an unknown unit, never as a prototype member.
const fromMetric = new Map<string, (n: number) => Pair>()
const fromUs = new Map<string, (n: number) => Pair>()
const add = (table: Map<string, (n: number) => Pair>, words: string, to: (n: number) => Pair) => {
	for (const word of words.split("|")) table.set(word, to)
}
const snap = (value: number, limit: number, small: string, big: string, factor: number): Pair =>
	value >= limit ? { amount: value / factor, unit: big } : { amount: value, unit: small }

// Into US: grams snap to pounds past 16 oz, millilitres to quarts past 32 fl oz.
add(fromMetric, "g|gram|grams", (n) => snap(n / 28.3495, 16, "oz", "lb", 16))
add(fromMetric, "kg|kilogram|kilograms", (n) => ({ amount: n * 2.20462, unit: "lb" }))
add(fromMetric, "ml|milliliter|milliliters|millilitre|millilitres", (n) =>
	snap(n / 29.5735, 32, "fl oz", "qt", 32),
)
add(fromMetric, "l|liter|liters|litre|litres", (n) => snap(n * 33.814, 32, "fl oz", "qt", 32))
// Into metric: everything snaps to the larger unit past 1000.
const grams = (n: number) => snap(n, 1000, "g", "kg", 1000)
const millilitres = (n: number) => snap(n, 1000, "ml", "l", 1000)
add(fromUs, "oz|ounce|ounces", (n) => grams(n * 28.3495))
add(fromUs, "lb|lbs|pound|pounds", (n) => grams(n * 453.592))
add(fromUs, "fl oz|floz|fluid ounce|fluid ounces", (n) => millilitres(n * 29.5735))
add(fromUs, "cup|cups", (n) => millilitres(n * 240))
add(fromUs, "pt|pint|pints", (n) => millilitres(n * 473.176))
add(fromUs, "qt|quart|quarts", (n) => millilitres(n * 946.353))
add(fromUs, "gal|gallon|gallons", (n) => ({ amount: n * 3.78541, unit: "l" }))

/**
 * A stored amount in the target system's natural unit, or undefined to show it as stored: a count,
 * a spoon, or a unit already in that system.
 */
export function convert(amount: number, unit: string, to: UnitSystem): Pair | undefined {
	const table = to === "us" ? fromMetric : fromUs
	return table.get(fold(unit))?.(amount)
}

/** Which system a unit belongs to; undefined for counts and the cook's spoons. */
export function systemOf(unit: string): UnitSystem | undefined {
	if (fromMetric.has(fold(unit))) return "metric"
	if (fromUs.has(fold(unit))) return "us"
	return undefined
}

const SPOONS = new Set(
	"tsp|tsps|teaspoon|teaspoons|tbsp|tbsps|tbs|tablespoon|tablespoons".split("|"),
)

/** A teaspoon and a tablespoon read the same in every system, so they never convert. */
export const isSpoon = (unit: string) => SPOONS.has(fold(unit))

/**
 * `value.toFixed(decimals)`, except that an exact tie rounds to even, as native's
 * `String(format: "%.2f")` does (0.125 → "0.12", 1.25 → "1.2"). toFixed rounds ties up; for every
 * other value both read the same exact binary value and agree.
 */
function fixed(value: number, decimals: number): string {
	// A double is an exact tie at `decimals` only when value × 2^(decimals+1) is an odd integer
	// (multiplying by a power of two is exact), so 1.45, stored a hair above, is never one.
	const halves = value * 2 ** (decimals + 1)
	if (!Number.isInteger(halves) || halves % 2 === 0) return value.toFixed(decimals)
	const factor = 10 ** decimals
	const floor = Math.floor(value * factor)
	return (floor % 2 === 0 ? floor / factor : (floor + 1) / factor).toFixed(decimals)
}

/** At most `maxDecimals` decimals, trailing zeros trimmed (0.3333 → "0.33", 2.0 → "2"). */
export function formatDecimal(value: number, maxDecimals = 2): string {
	const text = fixed(value, maxDecimals)
	return text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text
}

const FRACTIONS: ReadonlyArray<readonly [number, string]> = [
	[1 / 8, "⅛"],
	[1 / 4, "¼"],
	[1 / 3, "⅓"],
	[3 / 8, "⅜"],
	[1 / 2, "½"],
	[5 / 8, "⅝"],
	[2 / 3, "⅔"],
	[3 / 4, "¾"],
	[7 / 8, "⅞"],
]

/** A quantity in kitchen fractions: 1.25 → "1¼", 0.5 → "½", 1.99 → "2", 1.7 → "1.7". */
export function formatQuantity(value: number): string {
	const rounded = Math.round(value * 1000) / 1000
	if (!(rounded > 0)) return "0"
	const whole = Math.trunc(rounded)
	const frac = rounded - whole
	if (frac < 0.04) return String(whole)
	if (1 - frac < 0.04) return String(whole + 1)
	// The closest fraction within tolerance (native takes the first in list order, so 2.66 read 2⅝).
	let glyph: string | undefined
	let best = 0.04
	for (const [fraction, mark] of FRACTIONS) {
		const off = Math.abs(frac - fraction)
		if (off < best) [best, glyph] = [off, mark]
	}
	if (glyph) return whole > 0 ? `${whole}${glyph}` : glyph
	return String(rounded)
}

/** A converted pair as cook-friendly text: one decimal (two below 1); undefined when it rounds to 0. */
export function convertedText(pair: Pair): string | undefined {
	const quantity = formatDecimal(pair.amount, pair.amount < 1 ? 2 : 1)
	return quantity === "0" ? undefined : `${quantity} ${pair.unit}`
}

/** The stored pair joined verbatim ("500 g"), decimals trimmed. */
export function joinAmount(
	amount: number | undefined,
	unit: string | undefined,
): string | undefined {
	const u = clean(unit)
	const q = amount === undefined ? undefined : formatDecimal(amount)
	if (q !== undefined) return u ? `${q} ${u}` : q
	return u || undefined
}

/**
 * A Shopping line's amount through the lens: Original joins the stored values verbatim, Metric and
 * US convert what honestly converts (never spoons). Native `UnitConversion.display(amount:unit:lens:)`.
 */
export function formatGroceryAmount(
	amount: number | undefined,
	unit: string | undefined,
	lens: UnitsLens,
): string | undefined {
	const u = clean(unit)
	if (lens !== "original" && amount !== undefined && u && !isSpoon(u)) {
		const pair = convert(amount, u, lens)
		const text = pair && convertedText(pair)
		if (text) return text
	}
	return joinAmount(amount, unit)
}

export interface UnitsLensOption {
	lens: UnitsLens
	/** "Original", "Metric", "US": the same words on Read, Cook and Shopping. */
	label: string
	/** What the choice buys you, as the units drawer's second line. */
	detail: string
	/** The ≤3-character glyph Shopping's top bar wears for the lens in force. */
	glyph: string
}

/** The units drawer's rows. Original speaks of the recipe in front of you, or of every recipe behind a list. */
export function unitsLensOptions(scope: "recipe" | "list"): UnitsLensOption[] {
	return [
		{
			lens: "original",
			label: "Original",
			detail: scope === "recipe" ? "As the recipe wrote it" : "As each recipe wrote it",
			glyph: "mix",
		},
		{ lens: "metric", label: "Metric", detail: "g, kg, ml, l", glyph: "g" },
		{ lens: "us", label: "US", detail: "oz, lb, fl oz", glyph: "oz" },
	]
}

/** The caveat under every lens (native spoons ruling), so a tablespoon under Metric reads as meant. */
export const UNITS_NOTE = "Spoons stay spoons. A tablespoon is the same in every system."
