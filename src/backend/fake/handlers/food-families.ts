// The foods people name as something they can't eat, and the words that give each one away in a recipe.
// The hosted backend checks every plan with a far longer list; this one keeps the demo and a self-hosted
// Buna from offering a dish that plainly has it. When in doubt a dish is left out: there are others.
const list = (text: string) => text.split(",").map((word) => word.trim())

const FISH = list(
	"fish, salmon, tuna, cod, anchovy, anchovies, sardine, mackerel, haddock, trout, halibut, sea bass, herring, dashi, bonito, caviar, worcestershire",
)
const CRUSTACEANS = list("crustacean, prawn, shrimp, crab, lobster, crayfish, langoustine")
const MOLLUSCS = list(
	"mollusc, mussel, clam, oyster sauce, oyster, squid, calamari, octopus, scallop, snail",
)
const TREE_NUTS = list(
	"nut, almond, cashew, walnut, hazelnut, pecan, pistachio, macadamia, candlenut, marzipan, praline, frangipane, amaretti, pesto",
)
const PEANUTS = list("peanut, groundnut, satay")
const MILK = list(
	"milk, dairy, cream, butter, buttermilk, cheese, yoghurt, yogurt, mozzarella, parmesan, parmigiano, pecorino, feta, telemea, paneer, ghee, ricotta, mascarpone, halloumi, burrata, cheddar, gouda, gruyère, gruyere, brie, camembert, comté, emmental, manchego, gorgonzola, stilton, quark, skyr, kefir, labneh, whey, casein, crème fraîche, creme fraiche, custard, béchamel, chocolate, butterscotch, pesto",
)
const GLUTEN = list(
	"wheat, flour, bread, pasta, noodle, spaghetti, macaroni, penne, rigatoni, rigati, fusilli, linguine, tagliatelle, lasagne, lasagna, gnocchi, ramen, udon, soba, couscous, semolina, bulgur, orzo, farro, freekeh, seitan, barley, malt, rye, spelt, oat, pita, pitta, naan, tortilla, flatbread, breadcrumb, panko, crouton, cracker, toast, baguette, ciabatta, brioche, bun, bagel, sourdough, focaccia, pastry, filo, phyllo, dough, pizza, pancake mix, wrap, soy sauce, beer",
)
const EGGS = list("egg, yolk, mayonnaise, mayo, aioli, meringue")
const SOYA = list("soy, soya, soybean, tofu, edamame, miso, tempeh, tamari, gochujang, hoisin")
const PORK = list(
	"pork, bacon, ham, gammon, pancetta, prosciutto, chorizo, salami, lardon, lard, speck, nduja, pepperoni, guanciale, sausage, frankfurter",
)
const ALCOHOL = list(
	"alcohol, wine, beer, ale, lager, cider, sherry, brandy, cognac, rum, vodka, whisky, whiskey, bourbon, marsala, vermouth, liqueur, mirin, sake",
)
const MEAT = [
	...PORK,
	...list(
		"meat, beef, chicken, turkey, duck, lamb, veal, mince, steak, meatball, venison, rabbit, gelatine",
	),
]
const SEA = [...FISH, "shellfish", ...CRUSTACEANS, ...MOLLUSCS]

/** By the word somebody would use, in the singular. */
const FAMILIES: Record<string, readonly string[]> = {
	shellfish: ["shellfish", ...CRUSTACEANS, ...MOLLUSCS],
	seafood: SEA,
	crustacean: CRUSTACEANS,
	mollusc: MOLLUSCS,
	fish: FISH,
	nut: [...TREE_NUTS, ...PEANUTS],
	"tree nut": TREE_NUTS,
	peanut: PEANUTS,
	milk: MILK,
	dairy: MILK,
	lactose: MILK,
	cheese: MILK,
	egg: EGGS,
	gluten: GLUTEN,
	wheat: GLUTEN,
	coeliac: GLUTEN,
	celiac: GLUTEN,
	soy: SOYA,
	soya: SOYA,
	soybean: SOYA,
	sesame: list("sesame, tahini, hummus, halva, za'atar"),
	celery: list("celery, celeriac"),
	sulphite: list("sulphite, wine, wine vinegar, cider vinegar"),
	pork: PORK,
	alcohol: ALCOHOL,
	halal: [...PORK, ...ALCOHOL, "gelatine", "gelatin"],
	kosher: [...PORK, ...CRUSTACEANS, ...MOLLUSCS, "shellfish"],
	meat: MEAT,
	vegetarian: [...MEAT, ...SEA],
	pescatarian: MEAT,
	vegan: [...MEAT, ...SEA, ...MILK, ...EGGS, "honey"],
}
/** One of these means all of its kind: who can't have prawns can't have crab. */
const WHOLE_KIND = [CRUSTACEANS, MOLLUSCS, TREE_NUTS.slice(0, -1)]

/** Words that only look like the food: coconut milk is no milk. */
const NOT_IT: ReadonlyArray<[readonly string[], RegExp]> = [
	[
		MILK,
		/\b(?:(?:coconut|almond|oat|soya?|rice|cashew|peanut|nut|vegan|plant-based|dairy-free|cocoa) (?:milk|cream cheese|cream|butter|cheese|yogh?urt)|butter ?beans?|cream of tartar)\b/giu,
	],
	[
		GLUTEN,
		/\b(?:(?:rice|corn|maize|gluten-free|almond|coconut|chickpea|gram|tapioca|potato|cassava|glass|starch) (?:flour|noodles?|tortillas?|pasta|bread))\b/giu,
	],
	[ALCOHOL, /\b(?:(?:wine|sherry|cider|beer) vinegar|(?:root|ginger) (?:beer|ale))\b/giu],
	[EGGS, /\bvegan (?:mayonnaise|mayo|aioli|eggs?)\b/giu],
	[FISH, /\bvegan (?:tuna|salmon|fish)\b/giu],
]

export const singular = (word: string) =>
	word
		.trim()
		.toLowerCase()
		.replace(/(?<=[^s])s$/u, "")

const escaped = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const anyOf = (words: readonly string[]) =>
	new RegExp(`(?<![\\p{L}])(?:${words.map(escaped).join("|")})(?:s|es)?(?![\\p{L}])`, "iu")

const LOOSE =
	/^(?:any|all|every|most|some|too much|anything with|raw|cooked|uncooked|fresh|dried|whole|big|kinds? of)\s+/iu

/** The words to look for when somebody can't eat `food`, a list of them ("nuts and sesame") included. */
function wordsFor(food: string): string[] {
	return food
		.split(/[,;/&+]|\b(?:and|or)\b/iu)
		.map((part) => part.trim())
		.filter(Boolean)
		.flatMap((part) => {
			let said = part
			while (LOOSE.test(said)) said = said.replace(LOOSE, "")
			const one = singular(said)
			const kind = WHOLE_KIND.find((words) => words.includes(one))
			const known = FAMILIES[one] ?? kind
			if (known) return [...known]
			// "tree nuts of any kind", "cow's milk": the food is somewhere in what they said.
			return [
				one,
				...Object.keys(FAMILIES)
					.filter((name) => anyOf([name]).test(said))
					.flatMap((name) => FAMILIES[name] ?? []),
			]
		})
}

const matchers = new Map<string, (text: string) => boolean>()

/** Looks for one food in a text. Kept, because a board asks the same few foods of every recipe. */
function matcherFor(food: string): (text: string) => boolean {
	const kept = matchers.get(food)
	if (kept) return kept
	const words = [...new Set(wordsFor(food))]
	const alike = NOT_IT.map(([family, pattern]) => ({
		pattern,
		words: words.filter((word) => family.includes(word)),
	})).filter((each) => each.words.length > 0)
	const plain = words.filter((word) => !alike.some((each) => each.words.includes(word)))
	const direct = plain.length > 0 ? anyOf(plain) : null
	const careful = alike.map((each) => ({ pattern: each.pattern, is: anyOf(each.words) }))
	const matcher = (text: string) =>
		Boolean(direct?.test(text)) ||
		careful.some(({ pattern, is }) => is.test(text.replace(pattern, " ")))
	matchers.set(food, matcher)
	return matcher
}

/** Whether a recipe's text plainly has one of these foods: whole words, so an eggplant is no egg. */
export const hasAny = (text: string, foods: readonly string[]): boolean =>
	foods.some((food) => matcherFor(food)(text))

/** The food a rule in somebody's own words is about ("allergic to strawberries", "vegetarian"), or the
 *  rule itself, for the foods somewhere in it. */
export const foodOfRule = (rule: string): string =>
	/(?:allerg\w*|intoleran\w*|sensitive) (?:to|of) (.+)$/iu.exec(rule)?.[1] ??
	/(?:avoids?|without|never(?: eats| has)?|(?:can['’]?t|cannot|won['’]?t|doesn['’]?t|does not) (?:eat|have|like|stand)|not?) (.+)$/iu.exec(
		rule,
	)?.[1] ??
	rule
