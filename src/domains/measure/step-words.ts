// The words of a step at the chosen servings and units (pure). An amount of one of the step's own
// ingredients, all of it or a part, follows the servings, so the words and the food under them agree. Any
// other number stays at the servings the recipe was written for, though it is said in the chosen
// units. The public catalog reads its steps the same way.
import { WEB_ADDRESS } from "@/lib/links"
import { type Amount, formatAmount } from "./amounts"
import { degreesText } from "./degrees"
import { isSpoon, type UnitsLens } from "./rules"

const NUMBER = String.raw`(?:\d+\s*[¼½¾⅛⅓⅔⅜⅝⅞]|\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[¼½¾⅛⅓⅔⅜⅝⅞])`
const AMOUNT = String.raw`(${NUMBER})(?:\s*(?:to|or|[-–])\s*(${NUMBER}))?\s*(kg|g|ml|litres?|liters?|l|tsp|tbsp|teaspoons?|tablespoons?|cups?|fl oz|oz|ounces?|lbs?|pounds?|quarts?)\b`
/** One amount, or the same one twice: "80 g (⅓ cup)". "1 200 g" is one number this cannot read. */
const IN_STEP = new RegExp(
	String.raw`(?<![\d¼½¾⅛⅓⅔⅜⅝⅞/.,]|\d\s)${AMOUNT}(?:(\s*\((?:about )?|\s*\/\s*)${AMOUNT}(\)?))?`,
	"gi",
)
/** After a size, not an amount: "a 400 g tin", "20 g each", "a 2 lb loaf tin". */
const SIZE =
	/^\)?[ -](?:(?:at a time|each|per|cans?|packs?|packages?|packets?|blocks?|balls?|pieces?|portions?|baking|pot)\b|(?:[a-z-]+ )?(?:tins?|jars?|dish(?:es)?|pans?|bowls?|moulds?|molds?|ramekins?)\b)/i
/** "2 x 200 g" is a size too, and "1 lb 4 oz" one amount said in two. */
const COUNTED = /\d\s*[x×]\s*$/i
const TWO_PART = [
	/(?:\d|[¼½¾])\s*(?:lbs?|pounds?|kg|l)\s+$/i,
	/^\s+\d+\s*(?:oz|ounces?|g|ml)\b/i,
] as const
/** What one piece or person gets is no part of the whole, and "from 80 ml to 60 ml" is a change. */
const APART = /\b(?:each|every|per|at a time|repeat)\b|\bfrom (?:about )?[\d¼½¾]/i

/** Numbers that are the same for any servings: times, degrees, lengths, "half", "both sides". */
const TIMELESS = new RegExp(
	String.raw`(?:step|gas(?: mark)?) \d+|${NUMBER}(?:\s*(?:to|or|[-–])\s*${NUMBER})?[\s-]*(?:(?:more|further|full|extra)\s)?(?:°|degrees|%|(?:sec(?:ond)?s?|min(?:ute)?s?|h(?:ou)?rs?|days?|weeks?|months?|cm|mm|inch(?:es)?|sides?|thirds?|halves|times)\b)`,
	"gi",
)
const ANY_NUMBER =
	/[\d¼½¾⅛⅓⅔⅜⅝⅞]|\b(?:two|three|four|five|six|seven|eight|nine|ten|twelve|dozen)\b(?! (?:sides?|thirds?|halves|times|minutes?|hours?|days?)\b)/i

/** "a tablespoon of the oil", "half a cup of": said in words, so it stays. */
const IN_WORDS = /\b(?:an?|half|quarter|one|two|three|the)[ -](?:teaspoon|tablespoon|cup)s? of\b/i

const SIGNS: Record<string, number> = { "¼": 1 / 4, "½": 1 / 2, "¾": 3 / 4, "⅛": 1 / 8, "⅓": 1 / 3 }
Object.assign(SIGNS, { "⅔": 2 / 3, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8 })

/** "1½", "1 1/2", "3/4" and "0,5" as a number; nobody weighs a thousandth of a gram, so "1,200 g" is 1200. */
function numberOf(text: string, unit = ""): number {
	const thousands = /^(?:g|ml)$/i.test(unit) && /^[1-9]\d{0,2}[.,]\d{3}$/.test(text)
	return (thousands ? text.replace(/[.,]/, "") : text)
		.replace(/[¼½¾⅛⅓⅔⅜⅝⅞]/g, (sign) => ` ${SIGNS[sign]}`)
		.trim()
		.split(/\s+/)
		.reduce((sum, part) => {
			const [top = 0, under = 1] = part.replace(",", ".").split("/").map(Number)
			return sum + top / under
		}, 0)
}

/** A unit as either side may spell it, in the smallest one of its kind. */
const SPELLED: ReadonlyArray<readonly [RegExp, string, number]> = [
	[/^g(rams?)?$/, "g", 1],
	[/^(kg|kilograms?)$/, "g", 1000],
	[/^(ml|millilit(er|re)s?)$/, "ml", 1],
	[/^(l|lit(er|re)s?)$/, "ml", 1000],
	[/^(tsps?|teaspoons?)$/, "tsp", 1],
	[/^(tbsps?|tbs|tablespoons?)$/, "tsp", 3],
	[/^cups?$/, "tsp", 48],
	[/^(qt|quarts?)$/, "ml", 946.353],
	[/^fl oz$/, "ml", 29.5735],
	[/^(oz|ounces?)$/, "oz", 1],
	[/^(lbs?|pounds?)$/, "oz", 16],
]
function smallest({ value, unit = "" }: Amount) {
	const word = unit.trim().toLowerCase()
	const own = SPELLED.find(([spelled]) => spelled.test(word))
	return own && { unit: own[1], value: value * own[2] }
}

const single = (word: string) => word.toLowerCase().replace(/(?:es|s)$/, "")
/** The word a food goes by: "extra virgin olive oil" is oil. */
const foodWord = ({ name = "" }: Amount) => single(name.split(/[\s-]+/).at(-1) ?? "")

/** Where the words about an amount end: "1 cup boiling water onto the oats" is no cup of oats. */
const PHRASE_END =
	/[.,;:()/–—]| (?:and|or|plus|for|from|in|into|on|onto|over|under|around|through|to|until|till|with|without|at|by|as|then|while|before|after|when) /i

/** Words around a food that leave it the same food: "the remaining softened butter". */
const PLAIN = new Set(
	"a an the of all half its your and or plus with remaining rest reserved other more another extra about around cold soft softened sifted packed"
		.split(" ")
		.map(single),
)
const JOINING = new Set("a an the of and or plus with your it".split(" "))
/** The everyday kind of a food, which a step calls by the food alone: "butter" beside peanut butter. */
const EVERYDAY = new Set(
	"all purpose plain unsalted salted granulated caster".split(" ").map(single),
)
const words = (text: string) => text.split(/[\s-]+/).filter(Boolean)

/**
 * The one of these foods that `said` names, the words before its last ("powdered" sugar). Two
 * sugars in a step, or words the ingredient doesn't have ("peanut" butter, "cooked" rice), and it
 * may be another food: then it still follows the servings, but not what the ingredient weighs.
 */
function named(said: readonly string[], foods: readonly Amount[]): Amount | undefined {
	const own = words(said.join(" "))
		.map(single)
		.filter((word) => !PLAIN.has(word))
	const first = (use: Amount) =>
		words(use.name ?? "")
			.slice(0, -1)
			.map(single)
	const special = (use: Amount) => first(use).filter((word) => !EVERYDAY.has(word))
	// "granulated sugar" is the plain "sugar" of the list, and never its powdered one.
	const same = (word: string, use: Amount) =>
		first(use).includes(word) || (EVERYDAY.has(word) && special(use).length === 0)
	const fits = foods.filter((use) => own.every((word) => same(word, use)))
	const exact = fits.filter((use) => special(use).every((word) => own.includes(word)))
	const sure = exact.length === 1 ? exact[0] : fits.length === 1 && foods.length === 1 && fits[0]
	if (sure) return sure
	const use = fits[0] ?? foods[0]
	return use && { value: use.value, unit: use.unit, name: use.name }
}

/**
 * The step's ingredient an amount is of: the food in the words after it ("1 tsp of the olive oil"),
 * or, when no words follow, the food right before it ("the flour (500 g)"). None when it is not sure:
 * a number that stays says so, a wrong one does not.
 */
function foodOf(before: string, sentence: string, rest: string, uses: readonly Amount[]) {
	if (APART.test(sentence)) return undefined
	const phrase = rest.split(PHRASE_END, 1)[0] ?? ""
	const next = phrase.split(/\s+/).filter(Boolean).slice(0, 5).map(single)
	if (next.length > 0) {
		const isFood = (word?: string) => uses.some((use) => foodWord(use) === word)
		let at = next.findIndex(isFood)
		// "1 cup chicken stock" is stock, also where the chicken is in the step.
		if (isFood(next[at + 1])) at += 1
		const foods = uses.filter((it) => foodWord(it) === next[at])
		const use = named(next.slice(0, Math.max(at, 0)), foods)
		// "1 cup milk powder" follows the milk's servings, but it is no milk to pour or to weigh.
		const itself = next.slice(at + 1).every((word) => word.endsWith("ly"))
		return itself || !use ? use : { value: use.value }
	}
	// "the flour (500 g)": what was said of it goes back to the last joining word.
	const back = /((?:\p{L}+[ -]){0,3})(\p{L}+)[\s,:(–—-]*(?:(?:about|around) )?$/u.exec(before)
	if (!back) return undefined
	const earlier = words(back[1] ?? "").map(single)
	const from = earlier.findLastIndex((word) => JOINING.has(word)) + 1
	const foods = uses.filter((use) => foodWord(use) === single(back[2] ?? ""))
	return named(earlier.slice(from), foods)
}

/** An amount of an ingredient the import weighed is weighed alike: ½ cup of its 1 cup, 125 g. A
 *  spoon of it stays a spoon. */
function asWeighed(amount: Amount, use: Amount | undefined): Amount {
	const { amountCanonical, unitCanonical, weight } = use ?? {}
	const [part, whole] = [smallest(amount), use && smallest(use)]
	if (!part || part.unit !== whole?.unit) return amount
	if (weight && !isSpoon(amount.unit ?? ""))
		return { ...amount, weight: { ...weight, grams: (weight.grams * part.value) / whole.value } }
	if (!amountCanonical || !unitCanonical) return amount
	return { ...amount, unitCanonical, amountCanonical: (amountCanonical * part.value) / whole.value }
}

/** "200 to 250 g", with the unit said once when both ends have the same. */
function rangeText(ends: Amount[], options: { lens: UnitsLens; scale: number }): string {
	const [low = "", high] = ends.map((end) => formatAmount(end, options))
	if (high === undefined || high === low) return low
	const unit = high.replace(/^[^a-z]+/i, "")
	return `${low.endsWith(` ${unit}`) ? low.slice(0, -unit.length - 1) : low} to ${high}`
}

/** Stands for an address while the words are read: no recipe has this character. */
const HELD = "\uE000"

const sentenceAt = (text: string, at: number) =>
	text.slice(text.lastIndexOf(". ", at) + 1).split(". ", 1)[0] ?? ""

/**
 * A step's text as read now. `kept` says that a number in it did not follow the servings: it is of
 * none of the step's ingredients ("500 ml of water"), or a count ("make five wells").
 */
export function stepWords(
	text: string,
	uses: readonly Amount[],
	reading: { lens: UnitsLens; scale: number },
): { text: string; kept: boolean } {
	const addresses = text.match(WEB_ADDRESS)
	if (!addresses) return wordsRead(text, uses, reading)
	// An address is no amount, whatever numbers are in it: it stays out, and comes back as it was.
	const read = wordsRead(text.replace(WEB_ADDRESS, HELD), uses, reading)
	return { ...read, text: read.text.replaceAll(HELD, () => addresses.shift() ?? "") }
}

function wordsRead(
	text: string,
	uses: readonly Amount[],
	{ lens, scale }: { lens: UnitsLens; scale: number },
): { text: string; kept: boolean } {
	if (lens === "original" && scale === 1) return { text, kept: false }
	const source = degreesText(text, lens)
	let left = source
	const said = source.replace(IN_STEP, (all, ...found) => {
		const [low, high, unit, between, low2, high2, unit2, end] = found as (string | undefined)[]
		const at = found[8] as number
		const [before, rest] = [source.slice(0, at), source.slice(at + all.length)]
		if (TWO_PART[0].test(before) || TWO_PART[1].test(rest)) return all
		if (SIZE.test(rest) || COUNTED.test(before)) {
			if (!COUNTED.test(before)) left = left.replace(all, "")
			return all
		}
		const read = (from?: string, to?: string, own?: string): Amount[] =>
			from && own
				? [from, ...(to ? [to] : [])].map((it) => ({ value: numberOf(it, own), unit: own }))
				: []
		const amounts = [read(low, high, unit), read(low2, high2, unit2)].filter((it) => it.length)
		const use = foodOf(before, sentenceAt(source, at), rest, uses)
		if (use) left = left.replace(all, "")
		// Beside its twin an amount keeps its unit: there is one for each system.
		const options = {
			lens: amounts.length > 1 ? ("original" as const) : lens,
			scale: use ? scale : 1,
		}
		const [first, second] = amounts.map((ends) => {
			const named = ends.map((it) => ({ ...asWeighed(it, use), name: use?.name ?? "it" }))
			const now = rangeText(named, options)
			return now === rangeText(named, { lens: "original", scale: 1 }) ? undefined : now
		})
		if (!first) return all
		return second ? `${first}${between}${second}${end}` : first
	})
	const kept = ANY_NUMBER.test(left.replace(TIMELESS, "")) || IN_WORDS.test(left)
	return { text: said, kept: scale !== 1 && kept }
}
