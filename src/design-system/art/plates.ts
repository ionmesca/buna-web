// Which Plate Studio plate a photoless dish is served on (native PlatePlaceholder.swift, DishKind).
// Read from the title alone, the one thing every dish surface has, so a recipe wears the same
// plate on its card, its page and its meal row, on the web and on the iPhone. Whole words,
// ignoring case and accents; "&" reads as "and". When a title names two kinds the last one named
// wins (the head noun comes last in English dish names: "egg toast" is bread, "pasta salad" is
// greens), and where two end together the longer phrase does ("tuna steak" is fish). No match is
// "unknown": the plain plate, never a logo and never a green ring.
// Source: native main (ecc43a67 + 43cc9429 "a tuna steak is fish"), 16 kinds on 2:1 table shots.

export type DishKind =
	| "pasta"
	| "fish"
	| "greens"
	| "soup"
	| "egg"
	| "bread"
	| "spicy"
	| "pancakes"
	| "pizza"
	| "skewer"
	| "chicken"
	| "meat"
	| "mushroom"
	| "tomato"
	| "lemon"
	| "unknown"

/** Comma-separated phrases, lower-case and accent-free (titles fold the same way before matching).
 * Order is native's; it only matters for a tie on the same last word, which no two kinds share. */
const KEYWORDS: ReadonlyArray<readonly [DishKind, string]> = [
	[
		"pasta",
		"pasta, spaghetti, penne, linguine, rigatoni, farfalle, fusilli, orzo, lasagne, lasagna, tagliatelle, gnocchi, pappardelle, ravioli, tortellini, macaroni, mac and cheese, bucatini, ziti, orecchiette, cannelloni, conchiglie, cavatappi",
	],
	[
		"fish",
		"fish, salmon, cod, tuna, trout, mackerel, sea bass, haddock, prawn, prawns, shrimp, seafood, scallop, scallops, mussels, clams, crab, lobster, squid, calamari, anchovy, anchovies, sardine, sardines, halibut, tilapia, sea bream, monkfish, swordfish, tuna steak, tuna steaks, salmon steak, salmon steaks, swordfish steak, swordfish steaks",
	],
	// No bare "bowl": a ramen bowl is soup.
	[
		"greens",
		"salad, slaw, greens, kale, spinach, rocket, arugula, caesar, broccoli, power bowl, power bowls, grain bowl, grain bowls, buddha bowl, buddha bowls, poke, bibimbap, broccoli steak, broccoli steaks, cauliflower steak, cauliflower steaks, cabbage steak, cabbage steaks",
	],
	["soup", "soup, broth, chowder, bisque, ramen, stew, dal, dhal, pho, laksa, gumbo, minestrone"],
	// No "poached" or "scrambled": they also cook pears, tofu and salmon.
	["egg", "egg, eggs, omelette, omelettes, omelet, frittata, shakshuka, quiche, quiches"],
	[
		"bread",
		"bread, toast, focaccia, sandwich, sandwiches, loaf, flatbread, flatbreads, bruschetta, crostini, bagel, bagels, sourdough, baguette, brioche",
	],
	["spicy", "chilli, chili, spicy, harissa, jalapeno, jalapenos, sriracha, gochujang"],
	["pancakes", "pancake, pancakes, waffle, waffles, crepe, crepes"],
	["pizza", "pizza, pizzas, calzone"],
	// No "grill" or "grilled": a way of cooking, not a dish.
	["skewer", "skewer, skewers, kebab, kebabs, kabob, kabobs, souvlaki, satay, yakitori, shish"],
	// No bare "wings", "thighs" or "chops": cauliflower has wings too.
	["chicken", "chicken, drumstick, drumsticks, turkey, poultry"],
	// No "burger": it may well be a bean burger. A steak alone is meat; a tuna, mushroom or
	// cauliflower steak is named in its own kind, and the longer phrase wins.
	[
		"meat",
		"beef, steak, steaks, lamb, pork, brisket, rib, ribs, meatball, meatballs, sausage, sausages, veal, venison",
	],
	[
		"mushroom",
		"mushroom, mushrooms, porcini, chanterelle, chanterelles, shiitake, mushroom steak, mushroom steaks",
	],
	// No "marinara": a sauce, and spaghetti marinara is pasta.
	["tomato", "tomato, tomatoes, caprese"],
	["lemon", "lemon, lemons"],
]

/** The keyword phrases split into words once, not once per title: a grid reads every card's title. */
const PHRASES: ReadonlyArray<readonly [DishKind, string[]]> = KEYWORDS.flatMap(([kind, phrases]) =>
	phrases.split(", ").map((phrase) => [kind, phrase.split(" ")] as const),
)

/** Folds a title the way native does: "&" as "and", no accents, lower case, letter runs only. */
function words(title: string): string[] {
	return title
		.replaceAll("&", " and ")
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.split(/[^\p{L}]+/u)
		.filter(Boolean)
}

/** The kind a dish title names; the last-named kind wins, no match is "unknown". */
export function dishKind(title: string | null | undefined): DishKind {
	const said = words(title ?? "")
	let last: { kind: DishKind; end: number; length: number } | undefined
	for (const [kind, parts] of PHRASES)
		for (let start = 0; start + parts.length <= said.length; start++) {
			if (!parts.every((part, i) => said[start + i] === part)) continue
			// The phrase ending last wins; at the same end the longer one, so "tuna steak" is fish.
			const end = start + parts.length - 1
			const later = end > (last?.end ?? -1)
			if (later || (end === last?.end && parts.length > last.length))
				last = { kind, end, length: parts.length }
		}
	return last?.kind ?? "unknown"
}

export interface Plate {
	/** Plate Studio id; the files are /art/plates/<id>.webp (2048 × 1024) and <id>-512.webp. */
	id: string
	/** Outer rim radius as a fraction of the photo's height (the plate is centred). */
	rim: number
	/** The drawing on the plate (art/doodles.art.ts), in its own inks. The plain plate has none. */
	doodle?: string
	/** What a plate without a drawing holds in a row, where a bare one reads as a missing picture. */
	rowDoodle?: string
}

export const PLATES: Record<DishKind, Plate> = {
	pasta: { id: "pasta-bistro-house", rim: 0.3746, doodle: "pasta" },
	fish: { id: "coupe-dashes-onion", rim: 0.3891, doodle: "fish" },
	greens: { id: "bowl-rimdots-tomato", rim: 0.3367, doodle: "basil" },
	soup: { id: "soup-lipline-onion", rim: 0.3582, doodle: "carrot" },
	egg: { id: "coupe-edge-ink", rim: 0.3668, doodle: "egg" },
	bread: { id: "dinner-lipline-tomato", rim: 0.3994, doodle: "bread" },
	spicy: { id: "bowl-wave-onion", rim: 0.34, doodle: "chilli" },
	pancakes: { id: "stand-dashes-onion", rim: 0.3979, doodle: "pancakes" },
	pizza: { id: "platter-wave-tomato", rim: 0.3818, doodle: "pizza-slice" },
	skewer: { id: "platter-dashes-ink", rim: 0.3831, doodle: "skewer" },
	chicken: { id: "walled-edge-tomato", rim: 0.3901, doodle: "drumstick" },
	meat: { id: "dinner-dashes-ink", rim: 0.3984, doodle: "steak" },
	mushroom: { id: "dinner-blocks-ink", rim: 0.3984, doodle: "mushroom" },
	tomato: { id: "side-bistro-tomato", rim: 0.3374, doodle: "tomato" },
	lemon: { id: "side-wave-onion", rim: 0.3374, doodle: "lemon" },
	// A thin dark lip on oat, never a green ring: it repeats down a grid, and green means "tap here".
	unknown: { id: "side-lipline-ink", rim: 0.3365, rowDoodle: "wooden-spoon" },
}

export const DISH_KINDS = Object.keys(PLATES) as DishKind[]

/** The plate for a dish title. */
export function plateFor(title: string | null | undefined): Plate {
	return PLATES[dishKind(title)]
}

/** The plate's 2:1 photo: 512 × 256 for thumbs (up to 128 px tall), 2048 × 1024 for cards and heroes. */
export function plateSrc(plate: Plate, small: boolean): string {
	return small ? `/art/plates/${plate.id}-512.webp` : `/art/plates/${plate.id}.webp`
}

/** The frame's side as the shot fills it, for CSS to work out: nothing is measured. */
const SIDE = "max(100cqh, 50cqw)"

/**
 * How a plate sits in a frame. From native: the 2:1 shot fills the frame's height (cropping the
 * table at the sides) until the frame is wider than 2:1, then its width, and the drawing is three
 * quarters of the rim radius across, never under 20 px. In a row's thumb, where native leaves the
 * plate bare, the same shot is seen from closer: the plate fills the tile, and the drawing is
 * 0.62 of it. Lengths are in the units of the frame, which is a CSS container (recipes.css
 * `plate-art`, which also keeps a line from thinning below 1.4 px on screen).
 */
export function plateLayout(plate: Plate, row: boolean) {
	return {
		/** How much larger than the frame the shot is laid out. */
		zoom: row ? 0.47 / plate.rim : 1,
		doodle: plate.doodle ?? (row ? plate.rowDoodle : undefined),
		drawing: row
			? `calc(0.62 * ${SIDE})`
			: `max(20px, calc(${(0.75 * plate.rim).toFixed(4)} * ${SIDE}))`,
	}
}
