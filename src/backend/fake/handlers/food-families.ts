// The foods people name as something they can't eat, and the words that give each one away in a recipe.
// The hosted backend checks every plan with a far longer list; this one keeps the demo and a self-hosted
// Buna from offering a dish that plainly has it.
const FISH = "fish salmon tuna cod anchovy anchovies sardine mackerel haddock trout"
const CRUSTACEANS = "prawn shrimp crab lobster crayfish langoustine"
const MOLLUSCS = "mollusc mussel clam oyster squid calamari octopus scallop snail"
const TREE_NUTS = "almond cashew walnut hazelnut pecan pistachio macadamia marzipan praline"
const GLUTEN =
	"wheat flour bread pasta noodle spaghetti couscous semolina bulgur orzo barley rye spelt pita tortilla breadcrumb"

const words = (...lists: string[]) => lists.flatMap((list) => list.split(" "))
const nuts = [...words(TREE_NUTS), "nuts", "brazil nut", "pine nut"]
const peanuts = ["peanut", "groundnut", "satay"]

const FAMILY_WORDS: Record<string, string[]> = {
	shellfish: ["shellfish", ...words(CRUSTACEANS, MOLLUSCS)],
	crustaceans: words(CRUSTACEANS),
	molluscs: words(MOLLUSCS),
	fish: words(FISH),
	seafood: ["shellfish", ...words(FISH, CRUSTACEANS, MOLLUSCS)],
	nuts: [...nuts, ...peanuts],
	"tree nuts": nuts,
	peanuts,
	milk: words(
		"milk cream butter cheese yoghurt yogurt mozzarella parmesan feta paneer ghee ricotta",
	),
	dairy: words(
		"milk cream butter cheese yoghurt yogurt mozzarella parmesan feta paneer ghee ricotta",
	),
	eggs: ["egg", "mayonnaise"],
	gluten: words(GLUTEN),
	wheat: words(GLUTEN),
	soya: words("soy soya tofu edamame miso tempeh"),
	sesame: ["sesame", "tahini"],
}

/** Whether a recipe's text plainly has one of these foods: whole words, so an eggplant is no egg. */
export function hasAny(text: string, foods: readonly string[]): boolean {
	const given = foods.flatMap((food) => FAMILY_WORDS[food.toLowerCase()] ?? [food.toLowerCase()])
	return given.some((word) => {
		const literal = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
		return new RegExp(`(?<![\\p{L}])${literal}(?:s|es)?(?![\\p{L}])`, "iu").test(text)
	})
}
