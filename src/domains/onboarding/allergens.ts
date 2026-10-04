// The allergen adapter (plan 1.7a, pure). Keep off speaks the EU 14 regulation names; the backend's
// quick set only understands its BIG_9 enum and silently drops anything else. So every pick reaches
// the backend three ways: the enum value when one exists, ingredient words for the first plan's
// filter, and a safety line ("- Mia: no peanuts") that arms the allergen floor for every later
// write. Typed words widen to every group they belong to and never narrow (onboarding v5.1 §3).

/** Whose list a pick is on: the whole table, or one person by first name. */
export type KeepOffWho = "Everyone" | (string & {})

export interface KeepOffPick {
	/** An EU name ("Tree nuts") or the person's own word ("Coriander"). */
	item: string
	who: KeepOffWho
}

/** Shown first; the other eleven open under More (v5 fix pass: four chip rows read as a questionnaire). */
export const QUICK_PICKS = ["Peanuts", "Tree nuts", "Milk"] as const

export const EU_ALLERGENS = [
	...QUICK_PICKS,
	"Eggs",
	"Cereals containing gluten",
	"Fish",
	"Crustaceans",
	"Sesame",
	"Molluscs",
	"Soya",
	"Celery",
	"Mustard",
	"Lupin",
	"Sulphites",
] as const

type EuAllergen = (typeof EU_ALLERGENS)[number]

/** The backend's enum (convex/catalogCore BIG_9) for each EU name that has one, plus the words. */
const ADAPTER: Record<EuAllergen, { allergen?: string; words: string[] }> = {
	Peanuts: { allergen: "peanut", words: ["peanut", "groundnut"] },
	"Tree nuts": {
		allergen: "treenut",
		words: [
			"almond",
			"cashew",
			"walnut",
			"hazelnut",
			"pecan",
			"pistachio",
			"macadamia",
			"brazil nut",
			"pine nut",
		],
	},
	Milk: { allergen: "milk", words: [] },
	Eggs: { allergen: "egg", words: [] },
	Fish: { allergen: "fish", words: ["fish sauce", "anchovy"] },
	Crustaceans: {
		allergen: "shellfish",
		words: ["prawn", "shrimp", "crab", "lobster", "crayfish", "langoustine"],
	},
	Molluscs: {
		words: [
			"mollusc",
			"squid",
			"calamari",
			"mussel",
			"clam",
			"oyster",
			"octopus",
			"scallop",
			"snail",
		],
	},
	"Cereals containing gluten": {
		allergen: "wheat",
		words: ["barley", "rye", "spelt", "oat", "couscous", "semolina", "bulgur"],
	},
	Soya: { allergen: "soy", words: ["tofu", "edamame", "miso", "tempeh"] },
	Sesame: { allergen: "sesame", words: ["tahini"] },
	Celery: { words: ["celery", "celeriac"] },
	Mustard: { words: ["mustard"] },
	Lupin: { words: ["lupin"] },
	Sulphites: { words: ["sulphite", "sulphur dioxide"] },
}

const isEu = (item: string): item is EuAllergen =>
	(EU_ALLERGENS as readonly string[]).includes(item)

/** Typed words, by their folded singular form, and the EU groups each widens to. */
const SYNONYMS: Record<string, EuAllergen[]> = (() => {
	const map: Record<string, EuAllergen[]> = {
		nut: ["Tree nuts", "Peanuts"],
		shellfish: ["Crustaceans", "Molluscs"],
		seafood: ["Fish", "Crustaceans", "Molluscs"],
	}
	const add = (eu: EuAllergen, words: string) => {
		for (const word of words.split(",")) map[word.trim()] = [eu]
	}
	add(
		"Tree nuts",
		"tree nut, cashew, almond, walnut, hazelnut, pecan, pistachio, macadamia, brazil nut, pine nut, praline, marzipan",
	)
	add("Peanuts", "peanut, groundnut, satay")
	add(
		"Milk",
		"milk, dairy, cheese, butter, cream, yoghurt, lactose, paneer, ghee, whey, casein, feta, mozzarella, parmesan",
	)
	add("Crustaceans", "crustacean, prawn, shrimp, crab, lobster, crayfish, langoustine")
	add("Molluscs", "mollusc, squid, calamari, mussel, clam, oyster, octopus, scallop, snail")
	add(
		"Cereals containing gluten",
		"gluten, wheat, barley, rye, spelt, oat, bread, pasta, flour, couscous, semolina, bulgur, orzo, noodle",
	)
	add("Soya", "soya, soy, soybean, tofu, edamame, miso, tempeh, soy sauce")
	add("Fish", "fish, salmon, tuna, cod, anchovy, sardine, mackerel, haddock, fish sauce")
	add("Eggs", "egg, mayonnaise, mayo")
	add("Sesame", "sesame, tahini")
	add("Sulphites", "sulphite, sulphur dioxide")
	add("Celery", "celery, celeriac")
	return map
})()

/** House spellings, so "yogurt" meets "yoghurt" and "sulfites" meets "Sulphites". */
const VARIANTS: Record<string, string> = {
	yogurt: "yoghurt",
	sulfite: "sulphite",
	sulfur: "sulphur",
	mollusk: "mollusc",
}

const singular = (word: string) => {
	if (/ies$/.test(word) && word.length > 4) return `${word.slice(0, -3)}y`
	if (/(ches|shes|sses|xes|oes)$/.test(word)) return word.slice(0, -2)
	if (/[^s]s$/.test(word) && word.length > 3) return word.slice(0, -1)
	return word
}

/** Case, punctuation, plurals and spellings folded away, so matching widens rather than narrows. */
function fold(text: string): string {
	return text
		.toLowerCase()
		.replace(/[’']/g, "")
		.replace(/[^a-z\s]/g, " ")
		.split(/\s+/)
		.filter(Boolean)
		.map((word) => {
			const one = singular(word)
			return VARIANTS[one] ?? VARIANTS[word] ?? one
		})
		.join(" ")
}

/**
 * What a typed word picks: an EU name picks its own chip; a known word widens to its EU groups
 * (each word of a phrase too, so "peanut butter" picks Peanuts and Milk); anything else is null and
 * stays the person's own word.
 */
export function mapTypedWord(word: string): { widened: boolean; items: EuAllergen[] } | null {
	const folded = fold(word)
	if (!folded) return null
	const eu = EU_ALLERGENS.find((name) => fold(name) === folded)
	if (eu) return { widened: false, items: [eu] }
	const whole = SYNONYMS[folded]
	if (whole) return { widened: true, items: [...whole] }
	const items: EuAllergen[] = []
	for (const part of folded.split(" "))
		for (const item of SYNONYMS[part] ?? []) if (!items.includes(item)) items.push(item)
	return items.length > 0 ? { widened: true, items } : null
}

const unique = <T>(values: T[]) => [...new Set(values)]

/**
 * Every form a recipe may write a word in, for the backend's filter (a lower-cased substring of
 * the title and ingredients): as given, each word singular ("berries" is not inside "berry"), and
 * both house spellings ("sulphite" is not inside "sulfites"). Only ever widens.
 */
function spellings(word: string): string[] {
	const given = word.trim().toLowerCase()
	const one = given.split(/\s+/).map(singular).join(" ")
	const forms = [given, one]
	for (const form of [given, one])
		for (const [variant, house] of Object.entries(VARIANTS)) {
			if (form.includes(house)) forms.push(form.replaceAll(house, variant))
			if (form.includes(variant)) forms.push(form.replaceAll(variant, house))
		}
	return unique(forms)
}

/** One "- Subject: no thing" line per distinct pick, in pick order (the safety doc's own format). */
export function safetyLinesFor(picks: readonly KeepOffPick[]): string[] {
	return unique(
		picks.map(
			(pick) =>
				`- ${pick.who === "Everyone" ? "Household" : pick.who.trim()}: no ${pick.item.trim().toLowerCase()}`,
		),
	)
}

export interface KeepOffWrites {
	/** BIG_9 enum values for `submitStructuredTurn`, sorted. */
	excludeAllergens: string[]
	/** Words the first plan's recipe filter matches, lower case. */
	excludeIngredients: string[]
	/** Lines for the household safety document. */
	safetyLines: string[]
}

/**
 * Everything the table keeps off, as the backend takes it. The first plan feeds everyone, so the
 * enum and the words cover every pick (everyone's and each person's); the safety lines keep who.
 */
export function keepOffWrites(picks: readonly KeepOffPick[]): KeepOffWrites {
	const allergens: string[] = []
	const words: string[] = []
	for (const pick of picks) {
		const item = pick.item.trim()
		if (!item) continue
		if (isEu(item)) {
			const entry = ADAPTER[item]
			if (entry.allergen) allergens.push(entry.allergen)
			words.push(...entry.words)
		} else words.push(item.toLowerCase())
	}
	return {
		excludeAllergens: unique(allergens).sort(),
		excludeIngredients: unique(words.flatMap(spellings)),
		safetyLines: safetyLinesFor(picks.filter((pick) => pick.item.trim())),
	}
}

const listWith = (word: "or" | "and") => (items: string[]) => {
	const lower = items.map((item) => item.toLowerCase())
	if (lower.length < 2) return lower.join("")
	return `${lower.slice(0, -1).join(", ")} ${word} ${lower.at(-1)}`
}

/**
 * The lines shown under the first plan's title. EU groups were checked against every recipe, so
 * they get "Nothing with"; the person's own words are only matched by name, so they get "Planned
 * around" and a nudge to check labels. Never "safe", "free from" or "guaranteed".
 */
export function keepOffLines(picks: readonly KeepOffPick[]): string[] {
	const items = unique(picks.map((pick) => pick.item.trim()).filter(Boolean))
	const eu = items.filter(isEu)
	const own = items.filter((item) => !isEu(item))
	const lines: string[] = []
	if (eu.length > 0) lines.push(`Nothing with ${listWith("or")(eu)}`)
	if (own.length > 0)
		lines.push(`Planned around ${listWith("and")(own)}. Check labels when you shop`)
	return lines
}
