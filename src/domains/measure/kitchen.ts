// How a cook says an amount (pure): what a scale and a spoon can measure, a unit that agrees with
// its number, kilos instead of 1250 g, spoons instead of a third of a fluid ounce. The public catalog says
// amounts the same way (docs/decisions/2026-12-26-amounts-a-cook-can-measure.md).
import { formatDecimal, formatQuantity, isSpoon } from "./rules"

export interface Measure {
	amount: number
	unit: string
}

const REGULAR =
	"cup|teaspoon|tablespoon|clove|slice|sprig|piece|can|tin|jar|stick|sheet|head|stalk|handful|packet|package|pack|sleeve|fillet|ball|cube|knob|strip|rib|ear|drop|bottle|block|gram|litre|liter|ounce|pound|quart|pint"
const IRREGULAR: ReadonlyArray<readonly [string, string]> = [
	["bunch", "bunches"],
	["pinch", "pinches"],
	["dash", "dashes"],
	["leaf", "leaves"],
	["loaf", "loaves"],
]
const PLURAL = new Map([
	...REGULAR.split("|").map((one) => [one, `${one}s`] as const),
	...IRREGULAR,
])
const SINGULAR = new Map([...PLURAL].map(([one, many]) => [many, one]))

/** "5 bunches", "½ cup": a unit agrees with its number. One this list lacks stays as written. */
function agreeing(unit: string, amount: number): string {
	const word = unit.toLowerCase()
	const one = SINGULAR.get(word) ?? (PLURAL.has(word) ? word : undefined)
	if (!one) return unit
	const said = amount > 1 ? (PLURAL.get(one) ?? one) : one
	return said === word ? unit : said
}

const KINDS = {
	small: new Set("g|gram|grams|ml|milliliter|milliliters|millilitre|millilitres".split("|")),
	large: new Set("kg|kilogram|kilograms|l|liter|liters|litre|litres".split("|")),
	us: new Set("oz|ounce|ounces|lb|lbs|pound|pounds|fl oz|qt|quart|quarts".split("|")),
}
const isGrams = (unit: string) => /^(g|k)/.test(unit)

/** The next unit down, for an amount too small to read in its own. */
const DOWN: ReadonlyArray<readonly [RegExp, string, number]> = [
	[/^cups?$/, "tbsp", 16],
	[/^(tbsps?|tbs|tablespoons?)$/, "tsp", 3],
	[/^(kg|kilograms?)$/, "g", 1000],
	[/^(l|lit(er|re)s?)$/, "ml", 1000],
]

const to = (value: number, step: number) => Math.round(value / step) * step
const nearer = (value: number, a: number, b: number) =>
	Math.abs(a - value) <= Math.abs(b - value) ? a : b

/** The amount a cook can measure; 0 when there is none within half of what is needed. */
function measurable(value: number, unit: string): number {
	let rounded: number
	if (KINDS.small.has(unit))
		rounded = to(value, value < 5 ? 0.1 : value < 20 ? 1 : value < 1000 ? 5 : 50)
	else if (KINDS.large.has(unit)) rounded = to(value, value < 0.5 ? 0.01 : 0.05)
	else if (KINDS.us.has(unit)) {
		const quarter = to(value, 0.25)
		rounded = Math.abs(quarter / value - 1) < 0.06 ? quarter : to(value, value < 1 ? 0.05 : 0.1)
	} else if (isSpoon(unit) || /^cups?$/.test(unit))
		rounded = nearer(value, to(value, 1 / 8), to(value, 1 / 3))
	else rounded = to(value, value >= 3 ? 1 : value >= 0.25 ? 0.25 : 0.125)
	return rounded > value * 1.5 ? 0 : rounded
}

function numberText(value: number, unit: string): string {
	if (KINDS.small.has(unit)) return formatDecimal(value, value >= 20 ? 0 : 1)
	if (KINDS.large.has(unit)) return formatDecimal(value)
	// Quarters of an ounce are on the scale; other parts of one read as decimals.
	if (KINDS.us.has(unit) && Math.abs(value * 4 - Math.round(value * 4)) > 0.001)
		return formatDecimal(value)
	return formatQuantity(value)
}

/**
 * An amount in words. `written` is the recipe's own number: only decimals no scale shows are
 * trimmed. Scaled and converted ones round to what a cook can measure.
 */
export function kitchenText({ amount, unit }: Measure, written = false): string {
	const word = unit.trim().toLowerCase()
	const shown = written ? amount : measurable(amount, word)
	const down = DOWN.find(([own]) => own.test(word))
	if (down && (shown === 0 || (KINDS.large.has(word) && amount < 0.1)))
		return kitchenText({ amount: amount * down[2], unit: down[1] }, written)
	if (shown === 0) return isSpoon(word) ? "a pinch" : `${formatDecimal(amount)} ${unit}`.trim()
	if (KINDS.small.has(word) && shown >= 1000 && Number.isInteger(to(shown / 10, 0.001)))
		return `${formatDecimal(shown / 1000)} ${isGrams(word) ? "kg" : "l"}`
	// Six teaspoons is a lot of counting. Two tablespoons is not.
	if (!written && word === "tsp" && shown >= 3 && Number.isInteger(to(shown / 1.5, 0.001)))
		return kitchenText({ amount: shown / 3, unit: "tbsp" })
	const number = numberText(shown, word)
	return unit ? `${number} ${agreeing(unit, shown)}` : number
}

/** A cup of these is a volume in metric too. A cup of anything else is a weight, or stays a cup. */
const LIQUID =
	/\b(water|stock|broth|milk|buttermilk|cream|kefir|oil|juice|wine|beer|ale|vinegar|syrup|honey|passata)$/i

const DRY = /\b(dried|dry|powdered|ice|cheese) (?:\w+ )*(milk|buttermilk|cream|stock)\b/i

export function isLiquid(name: string): boolean {
	const said = name.replace(/[-_]/g, " ").trim()
	return LIQUID.test(said) && !DRY.test(said)
}

/** A converted amount in the unit a cook would use; undefined for one nobody weighs in ounces. */
export function handy({ amount, unit }: Measure): Measure | undefined {
	if (unit === "oz" && amount < 0.24) return undefined
	if (unit !== "fl oz" || amount >= 0.95) return { amount, unit }
	if (amount < 0.02) return undefined
	return amount < 0.49 ? { amount: amount * 6, unit: "tsp" } : { amount: amount * 2, unit: "tbsp" }
}
