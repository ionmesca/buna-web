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
const DIETS_OF: Array<[RegExp, Diet[]]> = [
	[/\bvegan\b|\bplant[- ]based\b/i, ["vegan"]],
	[/\bvegetarian\b|\bveggie\b|\bpescatarian\b|\bmeat\b/i, ["vegetarian"]],
	[/\bpork\b|\balcohol\b|\bhalal\b|\bkosher\b/i, ["no pork or alcohol"]],
]
const KOSHER: Allergen[] = ["crustaceans", "molluscs"]

/** Words around a food that name none. */
const AROUND = new Set(
	wordsOf(
		"a an the and or nor of to in on at by for from with without no not any all none never ever is are am was be been has have had having " +
			"he she they we i it his her their our my him them who that this these those there only just also even still " +
			"allergic allergy allergies allergen intolerant intolerance sensitive sensitivity reaction reacts react carries carry anaphylaxis anaphylactic anaphylactically epipen epi pen hives coeliac celiac disease " +
			"cannot can can't cant won't wont don't dont doesn't doesnt eat eats eating have touch tolerate avoid avoids avoiding strict strictly severe severely mild mildly bad badly very really quite extremely slightly highly " +
			"food foods product products diet dietary free thing things anything everything something stuff kind kinds type types trace traces amount amounts small large little lot lots much many some may might " +
			"fresh raw cooked baked fried dried ground whole hot cold uncooked roasted tree but except fine ok okay when if because so please doctor says since like unless contain contains containing made " +
			"vegetarian vegan veggie pescatarian plant based halal kosher meat pork alcohol t s",
	),
)

/** Foods with two names, or that hide in others. */
const ALSO: Record<string, string> = {
	aubergine: "eggplant",
	eggplant: "aubergine",
	cilantro: "coriander",
	coriander: "cilantro",
	corn: "sweetcorn cornflour cornstarch cornmeal polenta tortilla",
	courgette: "zucchini",
	zucchini: "courgette",
	chickpea: "garbanzo hummus",
	mushroom: "porcini shiitake portobello chestnut",
	chilli: "chili chile",
	chili: "chilli chile",
	tomato: "passata ketchup",
	beef: "steak brisket",
	citrus: "lemon lime orange grapefruit",
}
const ALSO_BY_WORD = new Map(
	Object.entries(ALSO).map(([food, more]) => [wordsOf(food)[0], wordsOf(more)]),
)

const parts = (text: string) => text.split(/[^\p{L}\p{M}'’ -]+|\b(?:and|or|nor|but)\b/iu)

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
	for (const rule of rules.map(joined)) {
		for (const [pattern, kept] of DIETS_OF)
			if (pattern.test(rule)) for (const diet of kept) diets.add(diet)
		if (/\bkosher\b/i.test(rule)) for (const allergen of KOSHER) leaveOut.add(allergen)
		for (const word of wordsOf(rule)) {
			const named = ALLERGENS_OF.get(word)
			if (named) for (const allergen of named) leaveOut.add(allergen)
			else if (!AROUND.has(word) && word.length > 2)
				for (const food of [word, ...(ALSO_BY_WORD.get(word) ?? [])]) words.add(food)
		}
	}
	return { leaveOut: [...leaveOut], diets: [...diets], words: [...words] }
}

/** Whether a recipe does without all of it, as far as what is written of it can tell. */
export const fits = (entry: BunaRecipe, avoid: Avoid): boolean =>
	avoid.diets.every((diet) => entry.diets.includes(diet)) &&
	![...entry.contains, ...entry.mayContain].some((has) =>
		avoid.leaveOut.includes(has as Allergen),
	) &&
	!avoid.words.some((word) => entry.words.has(word))

const NOTHING =
	/^(none|nothing|nope|no|n\/a|no (known |food |other )*(allerg(y|ies)|intolerances?|restrictions?)|not allergic to anything|eats? everything)( (known|at all|so far))?(,? (thanks|thank you))?$/i
/** Before a food: "allergic to", "can't have any". */
const BEFORE =
	/^((he|she|they|i|is|are|am|a|an|has|have|severely|very|strictly|allergic|allergy|allergies|intolerant|intolerance|sensitive|avoids?|to|no|any|all|can(no|['’])?t|does ?n['’]t|do ?n['’]t|eat|eats|have|of|anything|everything|with) )+/i
const AFTER = /[ -](allerg(y|ies|ic)|intoleran(t|ce)|free)$/i
const COELIAC = /\bc(o)?eliac( disease)?\b/gi
const DIET = /^(vegan|vegetarian|pescatarian|halal|kosher)$/i
/** Said with a limit or a detail, it stays in the person's own words. */
const DETAIL =
	/\b(not|isn['’]t|aren['’]t|never|only|just|except|unless|but|if|when|fine|ok|okay|trace|traces|some|sometimes|used|longer|small|severe(ly)?|anaphyla\w*|epi[- ]?pen|cooked|raw|baked|may|might|can|eats?|likes?|loves?)\b/i

/**
 * The lines for what somebody said they can't eat: "peanuts and kiwi" is "no peanuts" and "no kiwi".
 * Anything with an exception or a detail stays whole, as they said it. None for "nothing".
 */
export function rulesFrom(said: string): string[] {
	const text = said.replace(/\s+/g, " ").replace(COELIAC, "gluten").trim()
	const whole = text.replace(/[.!]+$/, "")
	if (!whole || NOTHING.test(whole)) return []
	const foods = parts(joined(whole))
		.map((part) => part.trim())
		.filter(Boolean)
		.map((part) => `${part} `.replace(BEFORE, "").trim().replace(AFTER, ""))
	const plain = foods.every(
		(food) => food.length > 0 && food.split(" ").length <= 3 && !DETAIL.test(food),
	)
	if (
		!plain ||
		DETAIL.test(whole.replace(/\b(can(no|['’])?t|does ?n['’]t|do ?n['’]t) (eat|have)\b/gi, ""))
	)
		return [whole]
	return [...new Set(foods.map((food) => (DIET.test(food) ? food : `no ${food}`).toLowerCase()))]
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "no peanuts" as the short word a card shows; undefined for a line in somebody's own words. */
export function plainFood(rule: string): string | undefined {
	if (DIET.test(rule)) return capital(rule)
	const food = /^no ([^,.;:]+)$/i.exec(rule)?.[1]
	return food && !DETAIL.test(food) ? capital(food) : undefined
}

/** Said of a person or as a taste, this belongs with what they can't eat. */
export const SOUNDS_LIKE_ALLERGY =
	/allerg|intoleran|anaphyla|c(o)?eliac|epi[- ]?pen|lactose|gluten|[ -]free\b|\b(can(no|['’])?t|must(n['’]t| not)) (eat|have)\b|\b(vegan|vegetarian|pescatarian|halal|kosher)\b/i
