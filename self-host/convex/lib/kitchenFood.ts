// What somebody can't eat: written down as a line everyone can read ("no peanuts"), and read back as
// what Buna's recipes have to do without. It reads widely on purpose. A word too many leaves out a
// dish; a word too few could hurt somebody.
import { type Allergen, type BunaRecipe, type Diet, wordsOf } from "./bunaRecipes"

/** The foods that name an allergen, in any form (wordsOf folds plurals). */
const FOODS: Record<Allergen, string> = {
	celery: "celery celeriac",
	crustaceans:
		"crustacean shellfish seafood prawn shrimp scampi crab lobster crayfish langoustine krill",
	egg: "egg mayonnaise mayo meringue albumen",
	fish: "fish seafood salmon tuna cod anchovy sardine mackerel haddock trout",
	gluten:
		"gluten wheat barley rye spelt oat bread pasta flour couscous semolina bulgur noodle coeliac celiac",
	lupin: "lupin lupine",
	milk: "milk dairy lactose cheese butter cream yoghurt yogurt whey casein ghee paneer",
	molluscs:
		"mollusc mollusk shellfish seafood squid calamari mussel clam oyster octopus scallop snail",
	mustard: "mustard",
	nuts: "nut treenut almond cashew walnut hazelnut pecan pistachio macadamia praline marzipan",
	peanuts: "peanut groundnut nut satay",
	sesame: "sesame tahini",
	soya: "soya soy soybean tofu edamame miso tempeh",
	sulphites: "sulphite sulfite sulphur sulfur",
}
const ALLERGENS_OF = new Map<string, Set<Allergen>>()
for (const [allergen, foods] of Object.entries(FOODS) as Array<[Allergen, string]>)
	for (const food of wordsOf(foods))
		ALLERGENS_OF.set(food, (ALLERGENS_OF.get(food) ?? new Set()).add(allergen))

/** Ways of eating, as the catalog knows them. Someone who eats fish but no meat gets no fish either. */
const DIETS_OF: Array<[Diet[], string]> = [
	[["vegan"], "vegan plant animal"],
	[["vegetarian"], "vegetarian veggie pescatarian pescetarian meat"],
	[["no pork or alcohol"], "pork alcohol halal kosher ham bacon wine beer"],
]
const DIETS_BY_WORD = new Map(
	DIETS_OF.flatMap(([diets, names]) => wordsOf(names).map((word) => [word, diets] as const)),
)
const KOSHER: Allergen[] = ["crustaceans", "molluscs"]
const MEAT =
	"meat beef steak mince veal lamb mutton pork ham bacon pancetta prosciutto chorizo salami sausage chicken turkey duck goose"
/** What gives a household's own dish away, which carries no diets: its words. */
const NOT_IN: Partial<Record<Diet, Set<string>>> = {
	vegan: new Set(wordsOf(`${MEAT} honey ${FOODS.fish} ${FOODS.milk} ${FOODS.egg}`)),
	vegetarian: new Set(wordsOf(`${MEAT} ${FOODS.fish} ${FOODS.crustaceans} ${FOODS.molluscs}`)),
	"no pork or alcohol": new Set(
		wordsOf("pork ham bacon pancetta prosciutto chorizo salami wine beer sherry brandy rum"),
	),
}

/** What a household's own dish may say instead of an allergen. Buna's recipes have theirs listed. */
const HIDES: Partial<Record<Allergen, string>> = {
	egg: "hollandaise bearnaise aioli frittata omelette",
	fish: "worcestershire bonito dashi caviar roe",
	gluten:
		"spaghetti penne fusilli rigatoni macaroni linguine tagliatelle lasagne orzo panko breadcrumb seitan soba udon ramen pastry cracker naan pitta baguette tortilla",
	milk: "parmesan mozzarella feta ricotta mascarpone cheddar halloumi creme kefir pesto",
	nuts: "pesto frangipane nutella",
	sesame: "hummus halva zaatar",
	soya: "tamari",
}
const HIDDEN = new Map<string, Allergen[]>()
for (const [allergen, foods] of Object.entries(HIDES) as Array<[Allergen, string]>)
	for (const food of wordsOf(foods)) HIDDEN.set(food, [...(HIDDEN.get(food) ?? []), allergen])

/** Words around a food that name none. */
const AROUND = new Set(
	wordsOf(
		"a an the and or nor of to in on at by for from with without no not any all none never ever is are am was be been has have had having " +
			"he she they we i it his her their our my him them who that this these those there only just also even still " +
			"allergic allergy allergies allergen intolerant intolerance sensitive sensitivity reaction reacts react carries carry anaphylaxis anaphylactic anaphylactically epipen epi pen hives disease " +
			"cannot can can't cant won't wont don't dont doesn't doesnt eat eats eating have touch tolerate avoid avoids avoiding strict strictly severe severely mild mildly bad badly very really quite extremely slightly highly " +
			"food foods products product diet dietary free thing things anything everything something stuff kind kinds type types trace traces amount amounts small large little lot lots much many some may might " +
			"fresh raw cooked baked fried dried ground whole cold uncooked roasted tree but except fine ok okay when if because so please doctor says like unless contain contains containing made based oil sauce powder age year since t s",
	),
)

/** Names for the same food, and foods it hides in: each one leaves out the others too. */
const SAME = [
	"aubergine eggplant",
	"cilantro coriander",
	"corn maize sweetcorn cornflour cornstarch cornmeal polenta",
	"courgette zucchini",
	"chickpea garbanzo hummus",
	"mushroom porcini shiitake portobello champignon",
	"chilli chillies chili chilies chile chiles chilly jalapeno gochujang gochugaru sriracha harissa sambal cayenne flake",
	"beef steak brisket",
	"scallion spring",
	"rocket arugula",
	"beetroot beet",
	"prawn shrimp",
	"capsicum pepper",
]
/** A word for many foods leaves out each of them. */
const MANY: Record<string, string> = {
	nut: "pine",
	treenut: "pine",
	tomato: "passata ketchup",
	citrus: "lemon lime orange grapefruit",
	poultry: "chicken turkey duck goose",
	legume: "bean lentil chickpea hummus pea peanut soy tofu",
	pulse: "bean lentil chickpea hummus pea peanut soy tofu",
	bean: "edamame",
	nightshade:
		"tomato passata ketchup potato pepper aubergine eggplant chilli chillies chili chile paprika gochujang gochugaru sriracha harissa sambal cayenne flake gnocchi",
	pepper: "paprika",
	potato: "gnocchi",
	garlic: "aioli",
	berry: "strawberry raspberry blueberry blackberry cranberry",
	berries: "strawberry raspberry blueberry blackberry cranberry",
	allium: "onion garlic leek shallot chive scallion spring",
	onion: "shallot scallion spring",
	spicy:
		"chilli chillies chili chile jalapeno gochujang gochugaru sriracha harissa sambal cayenne flake",
	seed: "sesame tahini sunflower pumpkin poppy chia flax",
	corn: "tortilla",
	maize: "tortilla",
}
const ALSO = new Map<string, Set<string>>()
const also = (word: string, more: string[]) =>
	ALSO.set(word, new Set([...(ALSO.get(word) ?? []), ...more]))
for (const group of SAME.map(wordsOf)) for (const word of group) also(word, group)
for (const [word, more] of Object.entries(MANY)) also(wordsOf(word)[0], wordsOf(more))

/** "shell fish" and "sea food" are one word each. */
const joined = (text: string) =>
	text.replace(/\bshell[- ]fish\b/gi, "shellfish").replace(/\bsea[- ]food\b/gi, "seafood")

export interface Avoid {
	leaveOut: Allergen[]
	diets: Diet[]
	/** Foods that are no known allergen: looked for in a recipe's title and ingredients. */
	words: string[]
}

export function avoidOf(rules: string[]): Avoid {
	const leaveOut = new Set<Allergen>()
	const diets = new Set<Diet>()
	const words = new Set<string>()
	for (const word of rules.flatMap((rule) => wordsOf(joined(rule)))) {
		const allergens = [...(ALLERGENS_OF.get(word) ?? [])]
		const kept = DIETS_BY_WORD.get(word) ?? []
		for (const allergen of allergens) leaveOut.add(allergen)
		for (const diet of kept) diets.add(diet)
		if (word === "kosher") for (const allergen of KOSHER) leaveOut.add(allergen)
		const more = ALSO.get(word) ?? []
		for (const food of more) {
			words.add(food)
			for (const allergen of ALLERGENS_OF.get(food) ?? []) leaveOut.add(allergen)
		}
		// The catalog knows its allergens and diets better than words do: coconut milk has no milk.
		const isLookedFor = allergens.length + kept.length === 0 && !/^\d+$/.test(word)
		if (isLookedFor && !AROUND.has(word)) words.add(word)
	}
	return { leaveOut: [...leaveOut], diets: [...diets], words: [...words] }
}

export const avoidsNothing = ({ leaveOut, diets, words }: Avoid) =>
	leaveOut.length + diets.length + words.length === 0

/** Whether a recipe does without all of it, as far as what is written of it can tell. */
export const fits = (entry: BunaRecipe, avoid: Avoid): boolean =>
	avoid.diets.every((diet) => entry.diets.includes(diet)) &&
	![...entry.contains, ...entry.mayContain].some((has) =>
		avoid.leaveOut.includes(has as Allergen),
	) &&
	!avoid.words.some((word) => entry.words.has(word))

/** Whether the words of a household's own dish name something to avoid. */
export const names = (text: string, { leaveOut, diets, words }: Avoid): boolean =>
	wordsOf(joined(text)).some(
		(word) =>
			words.includes(word) ||
			leaveOut.some(
				(allergen) => ALLERGENS_OF.get(word)?.has(allergen) || HIDDEN.get(word)?.includes(allergen),
			) ||
			diets.some((diet) => NOT_IN[diet]?.has(word)),
	)

/** The rules Buna can't be sure to read whole: a word in them is none of the foods listed here. A recipe
 *  that names it is left out, but one may have it under another name: "lamb" as mutton, "fruit". */
export const unsureRules = (rules: string[]): string[] =>
	rules.filter(
		(rule) =>
			avoidsNothing(avoidOf([rule])) ||
			!wordsOf(joined(rule)).every(
				(word) =>
					AROUND.has(word) || ALLERGENS_OF.has(word) || DIETS_BY_WORD.has(word) || ALSO.has(word),
			),
	)

const NOTHING = new Set(
	wordsOf(
		"no none nope nothing not na n a known know of that we i or and any anything everything at all so far yet eat eats food foods special other dietary allergy allergies allergic intolerance intolerances restriction restrictions requirement requirements preferences to thanks thank you",
	),
)
/** "None", "no known allergies", "eats everything". */
const isNothing = (said: string) =>
	/^(no|none|nope|nothing|not|n\/a|eats? (anything|everything))\b/i.test(said) &&
	wordsOf(said).every((word) => NOTHING.has(word))

/** Named for the person, not for a food: "no coeliac" would say the opposite. */
const CONDITIONS = new Set(
	wordsOf(
		"coeliac celiac vegan vegetarian veggie pescatarian pescetarian halal kosher plant animal",
	),
)
const isFood = (word: string) =>
	!CONDITIONS.has(word) && (ALLERGENS_OF.has(word) || DIETS_BY_WORD.has(word) || ALSO.has(word))
/** One or two bare words: "peanuts", "tree nuts". */
const BARE = /^(?:no )?([\p{L}\p{M}][\p{L}\p{M}'’-]*(?: [\p{L}\p{M}'’-]+)?)$/iu
const bareWords = (said: string): string | undefined => {
	const words = BARE.exec(said)?.[1]
	return words && wordsOf(words).every((word) => !AROUND.has(word)) ? words : undefined
}

/**
 * The lines for what somebody said they can't eat: "peanuts and fish" is "no peanuts" and "no fish".
 * Anything but foods Buna knows stays as they said it. None for "nothing".
 */
export function rulesFrom(said: string): string[] {
	const whole = said
		.replace(/\s+/g, " ")
		.replace(/[.!\s]+$/, "")
		.trim()
	if (!whole || isNothing(whole)) return []
	const parts = whole.split(/\s*(?:[,;/&]|\b(?:and|or)\b)\s*/i).filter(Boolean)
	const lines = parts.flatMap((part) => {
		const words = bareWords(part)
		if (!words) return []
		return wordsOf(words).every(isFood) ? `no ${words.toLowerCase()}` : part
	})
	return lines.length < parts.length ? [whole] : [...new Set(lines)]
}

const ALIKE = ["milk dairy", "coeliac celiac", "soya soy soybean"].map(wordsOf)
const ruleKey = (rule: string) =>
	[
		...new Set(
			wordsOf(rule).map((word) => ALIKE.find((group) => group.includes(word))?.[0] ?? word),
		),
	]
		.filter((word) => !["no", "allerg", "allergic"].includes(word))
		.sort()
		.join(" ")
/** Whether two rules say the same: "no fish" and "fish allergy", but not "raw fish". */
export const isSameRule = (a: string, b: string): boolean => ruleKey(a) === ruleKey(b)

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "no peanuts" as the short word a card shows; undefined for a line in somebody's own words. */
export function plainFood(rule: string): string | undefined {
	const words = bareWords(rule)
	return words && capital(words)
}

const REACTS =
	/allerg|intoleran|anaphyla|c(o)?eliac|epi[- ]?pen|\b(hives|lactose|gluten|ill|sick|rash|itch\w*|vomit\w*|swell\w*|swollen|reacts?|reaction)\b|[ -]free\b|\b(can ?(no|['’])?t|must(n['’]t| not)) (eat|have)\b/i
const REFUSES =
	/\b(steers? clear|kill\w*|deadly|no|not|never|without|cannot|avoids?|doesn['’]?t|don['’]?t|can['’]?t|won['’]?t)\b/i
const DIET = /\b(vegans?|vegetarians?|veggie|pesc[ae]tarians?|halal|kosher)\b/i
const PREFERS = /\b(likes?|loves?|fan|hates?|fond|enjoys?|cares?|prefers?)\b/i
/** Belongs with what they can't eat. A taste may name a food by itself ("pasta"); said of a person,
 *  an allergen without a word of liking is more likely an allergy. */
export const soundsLikeAllergy = (text: string, isTaste = false): boolean =>
	text.split(/[,;.()]|\b(?:and|but)\b/i).some((part) => {
		if (REACTS.test(part)) return true
		if (PREFERS.test(part)) return false
		const { leaveOut, diets } = avoidOf([part])
		const isNamed = leaveOut.length + diets.length > 0
		return DIET.test(part) || (isNamed && (!isTaste || REFUSES.test(part)))
	})
