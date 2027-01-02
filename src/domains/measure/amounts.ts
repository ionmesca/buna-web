// One recipe amount as a person reads it (pure): the lens converts only within a dimension and only
// what honestly converts, and how the result is said is kitchen.ts. Native
// `RecipeIngredient.amountText(ratio:lens:)` still says it the older way (decision
// 2026-12-26-amounts-a-cook-can-measure).
import { degreesSystem } from "./degrees"
import { handy, isLiquid, kitchenText, type Measure } from "./kitchen"
import { convert, isSpoon, systemOf, type UnitSystem, type UnitsLens } from "./rules"

/**
 * An amount as the backend stores it on a recipe ingredient (`recipes.ingredients[]`). Only `value`
 * is required; the measure fields come from parsed imports and are what the lens converts from.
 */
export interface Amount {
	value: number
	/** The recipe's unit as written ("g", "cup", "tbsp"); absent for counted things. */
	unit?: string
	/** The ingredient's name; a unit that only repeats it is dropped ("4", not "4 egg yolk"). */
	name?: string
	/** The canonical spelling of `unit` ("tablespoon" → "tbsp"). */
	unitNormalized?: string
	/** "volume" | "mass" | "count"; a count never converts. */
	unitKind?: string
	/** The system the record says it was written in: "metric", "us", "us_fda" or "unknown". */
	unitSystem?: string
	/** The same measure in the backend's canonical unit (what the importer actually measured). */
	amountCanonical?: number
	unitCanonical?: string
	/** What the line weighs when it is measured by the cup, the stick or the packet; `about` when
	 *  that is a pack's usual size and not one the recipe states. */
	weight?: { grams: number; about?: boolean }
}

/** The record's own word for its system, when it names one we can act on ("unknown" is not one). */
function recordedSystem(raw: string | undefined): UnitSystem | undefined {
	const word = raw?.trim().toLowerCase()
	if (word === "metric") return "metric"
	if (word === "us" || word === "us_fda") return "us"
	return undefined
}

/** The weight to read a line in. Spoons stay spoons, whatever is in them. */
const weightOf = ({ unit, unitNormalized, weight }: Omit<Amount, "value">) =>
	isSpoon((unitNormalized ?? unit ?? "").trim()) ? undefined : weight

/** The measure to show in `system`, or undefined to leave the stored one alone. */
function convertedMeasure(amount: Amount, scale: number, system: UnitSystem): Measure | undefined {
	const weight = system === "metric" ? weightOf(amount) : undefined
	if (weight) return { amount: weight.grams * scale, unit: "g" }
	if (amount.unitKind === "count") return undefined
	const stored = (amount.unitNormalized ?? amount.unit ?? "").trim()
	if (!stored || isSpoon(stored)) return undefined
	const storedSystem = recordedSystem(amount.unitSystem) ?? systemOf(stored)
	if (storedSystem === system) return undefined
	const canonicalUnit = amount.unitCanonical?.trim()
	// A cup of flour is no 240 ml: it is what it weighs, or it stays a cup.
	const weighed =
		amount.amountCanonical !== undefined && canonicalUnit && /^k?g$/i.test(canonicalUnit)
	if (/^cups?$/i.test(stored) && amount.name && !isLiquid(amount.name) && !weighed) return undefined
	if (amount.amountCanonical !== undefined && canonicalUnit) {
		const canonical = { amount: amount.amountCanonical * scale, unit: canonicalUnit }
		if (systemOf(canonical.unit) === system) return canonical
		return convert(canonical.amount, canonical.unit, system)
	}
	return convert(amount.value * scale, stored, system)
}

/**
 * What a recipe is written in: one system, "original" when it mixes both, or undefined when nothing
 * in it is measured (counts and spoons read the same everywhere). A recipe of only those still has
 * an oven to heat, so its steps' temperatures count then.
 */
export function writtenIn(
	amounts: readonly Omit<Amount, "value">[],
	steps: readonly { text: string }[] = [],
): UnitSystem | "original" | undefined {
	const weighs = (sticks: boolean) =>
		amounts.some((it) => weightOf(it) && /^sticks?$/i.test(it.unit?.trim() ?? "") === sticks)
	const systems = new Set<UnitSystem>(
		amounts.flatMap(({ unit, unitNormalized, unitKind, unitSystem }) => {
			const written = (unitNormalized ?? unit ?? "").trim()
			if (unitKind === "count" || !written || isSpoon(written)) return []
			return recordedSystem(unitSystem) ?? systemOf(written) ?? []
		}),
	)
	// A stick of butter is only ever a US measure. A pack is neither, but metric says what it weighs.
	if (weighs(true)) systems.add("us")
	if (systems.size > 1 || (!systems.has("us") && weighs(false))) return "original"
	if (systems.size > 0) return [...systems][0]
	// "1 can" that the import weighed still converts, so it can be read in either.
	const weighed = amounts.find((it) => it.unitKind !== "count" && it.unit && it.unitCanonical)
	return weighed?.unitCanonical
		? systemOf(weighed.unitCanonical)
		: degreesSystem(steps.map((step) => step.text))
}

const despace = (s: string) => s.replace(/[-_]/g, " ")
const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ")
const QUALIFIERS =
	"extra virgin |fresh |organic |large |small |medium |whole |raw |dried |frozen |canned ".split(
		"|",
	)

/** The backend's plural fold, applied once ("-ies"→"-y", "-oes"→"-o", "-es"/"-s" dropped). */
function singular(s: string): string {
	if (s.endsWith("ies")) return `${s.slice(0, -3)}y`
	if (s.endsWith("oes")) return s.slice(0, -2)
	if (s.endsWith("ses") || s.endsWith("ches")) return s
	if (s.endsWith("es")) return s.slice(0, -2)
	if (s.endsWith("s") && !s.endsWith("ss")) return s.slice(0, -1)
	return s
}

/** The backend's dedup fold: one leading qualifier off, then the plural fold. */
function dedup(s: string): string {
	let value = normalize(s)
	const qualifier = QUALIFIERS.find((q) => value.startsWith(q))
	if (qualifier) value = value.slice(qualifier.length)
	return normalize(singular(value))
}

/** True when the unit is just the ingredient's own name ("egg yolk" on "egg-yolk"). */
function unitRepeatsName(unit: string, name: string | undefined): boolean {
	if (!name) return false
	const u = despace(unit)
	const n = despace(name)
	return normalize(u) === normalize(n) || dedup(u) === dedup(n)
}

/**
 * One amount as the person reads it: in the lens's units (Original keeps the recipe's), scaled by
 * `scale` (selected servings / the recipe's servings), as a cook can measure it: "½ cup", "250 g",
 * "1½ tbsp", "1.25 kg".
 */
export function formatAmount(amount: Amount, options: { lens: UnitsLens; scale?: number }): string {
	const scale = options.scale ?? 1
	if (options.lens !== "original") {
		const pair = convertedMeasure(amount, scale, options.lens)
		const said = pair && handy(pair)
		const weight = options.lens === "metric" ? weightOf(amount) : undefined
		const about = weight?.about ? "about " : ""
		// The weight of the recipe's own line is its own number: a stick is 113 g, not 115.
		const own = scale === 1 && !!weight && !about && weight.grams < 1000
		if (said) return about + kitchenText(said, own)
	}
	const unit = amount.unit?.trim()
	const own = unit && !unitRepeatsName(unit, amount.name) ? unit : ""
	return kitchenText({ amount: amount.value * scale, unit: own }, scale === 1)
}
