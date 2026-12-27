// The picture of a food, from its name: heybuna.com serves a cut-out for about 1,200 foods, free to
// reuse (public/art/NOTICE.md). A row gets its pictures as it is read and never keeps them, so
// recipes added earlier have them too, and a renamed line changes its picture.
import pictures from "../../catalog/pictures.json"
import { nameKey } from "./nameKey"

const SITE = "https://heybuna.com"

/** Name → address. Every name nameKey can spell: the picture's own, and what else the food is called. */
const addresses = new Map<string, string>()
for (const [place, foods] of Object.entries(pictures))
	for (const [slug, names] of Object.entries(foods))
		for (const name of [nameKey(slug), ...names])
			addresses.set(name, `${SITE}/${place}/${slug}.webp`)

/** What a food was made into. In "chipotle paste" the food is the word in front. */
const FORMS = new Set(
	"paste powder sauce oil juice puree extract essence flakes seeds seed zest stock water".split(
		" ",
	),
)

/** Whose cream or milk isn't for cooking. */
const NOT_FOOD = new Set("hand face body foot shaving sun cat dog pet".split(" "))

/** "tomatoes" → "tomato", "berries" → "berry", "limes" → "lime". */
const singulars = (name: string) => [
	name.replace(/ies$/, "y"),
	name.replace(/es$/, ""),
	name.replace(/s$/, ""),
]

const known = (name: string) =>
	[name, ...singulars(name)].map((form) => addresses.get(form)).find(Boolean)

/**
 * A name nobody listed is read from its end, as English puts the food last: "ripe vine tomatoes" is
 * tomatoes. Not past a word that is a food itself ("walnut butter" isn't butter), nor down to a form.
 */
function find(name: string): string | undefined {
	const words = nameKey(name).split(" ")
	for (let from = 0; from < words.length; from++) {
		const rest = words.slice(from).join(" ")
		const dropped = words[from - 1]
		if (from > 0 && (NOT_FOOD.has(dropped) || known(dropped) || FORMS.has(rest))) return undefined
		const address = known(rest)
		if (address) return address
	}
	return undefined
}

/** A library names the same foods over and over. */
const found = new Map<string, string | undefined>()

export function pictureFor(name: unknown): string | undefined {
	if (typeof name !== "string") return undefined
	if (!found.has(name)) {
		// Whatever people type is remembered, up to a point.
		if (found.size > 5000) found.clear()
		found.set(name, find(name))
	}
	return found.get(name)
}

type Named = { name?: unknown; imageUrl?: unknown }

const pictured = <Row extends Named>(row: Row): Row => {
	const imageUrl = row.imageUrl ? undefined : pictureFor(row.name)
	return imageUrl ? { ...row, imageUrl } : row
}

/** A stored row with the pictures of the foods it names. */
export function withPictures<Row extends object>(table: string, row: Row): Row {
	if (table === "shoppingItems" || table === "pantryItems") return pictured(row)
	const { ingredients } = row as { ingredients?: unknown }
	if (table === "recipes" && Array.isArray(ingredients))
		return { ...row, ingredients: ingredients.map(pictured) }
	return row
}

const OURS = Object.keys(pictures).map((place) => `${SITE}/${place}/`)
const isOurs = (value: unknown) =>
	typeof value === "string" && OURS.some((start) => value.startsWith(start))

/** A row as it is stored: without the pictures `withPictures` gave it. */
export function toStored(row: object): string {
	const json = JSON.stringify(row)
	if (!OURS.some((start) => json.includes(start))) return json
	return JSON.stringify(row, (key, value) =>
		key === "imageUrl" && isOurs(value) ? undefined : value,
	)
}
