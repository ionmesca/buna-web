// The aisle an ingredient is bought in, guessed from its name, so a shopping list sorts by aisle and
// a recipe shows the right glyphs without an ingredient database. The words are the app's own
// (src/design-system/art/aisles.ts). The first rule that matches wins, so the shelf forms of a food
// ("tomato paste", "coconut milk", "chicken stock") come before the food itself.

const RULES: ReadonlyArray<readonly [aisle: string, words: string]> = [
	["frozen", "frozen"],
	["produce", "(lemon|lime) juice|garlic cloves|cloves garlic|sugar snap peas|baking potato(es)?"],
	["bakery", "tortillas?"],
	[
		"pantry",
		"tinned|canned|dried|powder|powdered|paste|purée|puree|stock|broth|bouillon|sauce|passata|vinegar|oil|flour|cornflour|cornmeal|polenta|starch|seasoning|spice|ground(?! (?:beef|pork|lamb|turkey|chicken|meat))|flakes?|seeds?|in brine|chickpeas?|lentils?|black beans?|white beans?|red beans?|butter beans?|kidney beans?|lima beans?|cannellini|great northern|chutney|jam|pesto|relish|mustard|mayonnaise|perinaise|salsa|hummus|harissa|miso|gochujang|gochugaru|doenjang|ssamjang|chunjang|sambal|sriracha|aminos|tamari|tahini",
	],
	["pantry", "coconut|(condensed|evaporated) milk|(peanut|nut|almond|cashew) butter"],
	[
		"pantry",
		"noodles?|pasta|spaghetti|rigatoni|fusilli|linguine|tagliatelle|macaroni|orzo|lasagne|gnocchi|spätzle|soba|udon|rice(?! cakes?)|couscous|quinoa|bulgur|oats?|grains|breadcrumbs|panko",
	],
	[
		"pantry",
		"salt|peppercorns?|(black|white|cayenne) pepper|paprika|cumin|turmeric|cinnamon|nutmeg|cardamom|cloves|saffron|star anise|allspice|garam masala|za.?atar|ras el hanout|oregano|msg|bay lea(f|ves)|sugar|syrup|honey|molasses|cocoa|cacao|chocolate|vanilla|extract|yeast|baking|bicarbonate|gelatine?|sprinkles|malt",
	],
	[
		"pantry",
		"nuts?|almonds?|walnuts?|pecans?|cashews?|peanuts?|pistachios?|candlenuts?|raisins|cranberries|dates?|capers?|olives?|cornichons|pickles?|pickled|sauerkraut|kimchi|preserved|artichoke hearts|seaweed|kelp|chips|crackers|biscuits|marshmallows?",
	],
	["beverages", "wine|rum|brandy|cognac|sherry|marsala|pernod|liqueur|beer|mirin|coffee|juice"],
	[
		"bakery",
		"bread|baguette|ciabatta|sourdough|brioche|buns?|bagels?|pita|flatbread|toast|shokupan|rolls?",
	],
	[
		"dairy",
		"eggs?|milk|butter|cream|crème fraîche|yogh?urt|kefir|cheese|cheddar|parmesan|parmigiano|pecorino|grana padano|mozzarella|burrata|ricotta|mascarpone|feta|halloumi|gouda|gruyère|brynza|cotija|margarine|puff pastry",
	],
	[
		"seafood",
		"fish|salmon|cod|tuna|trout|prawns?|shrimps?|crab|mussels?|squid|sardines?|anchov(y|ies)",
	],
	[
		"meat",
		"beef|steaks?|pork|lamb|mutton|chicken|turkey|duck|hen|oxtail|ribs?|rib eye|ribeye|bacon|pancetta|guanciale|ham|sausages?|frankfurters?|mince|lard|marrow|spam|chorizo",
	],
	[
		"produce",
		"onions?|shallots?|scallions?|garlic|leeks?|chives?|ginger|galangal|lemongrass|chill?i(es|s)?|jalapeños?|peppers?|tomato(es)?|potato(es)?|carrots?|celery|celeriac|parsnips?|turnips?|radish(es)?|fennel|cabbage|kale|cavolo nero|spinach|lettuce|arugula|rocket|watercress|greens|salad|leaves|broccoli(ni)?|cauliflower|asparagus|aubergines?|eggplants?|courgettes?|zucchinis?|squash|pumpkin|cucumbers?|mushrooms?|peas?|beans?|sprouts|corn|sweetcorn|edamame|tofu|tempeh|avocados?|plantain|bok choy|pak choi",
	],
	[
		"produce",
		"parsley|coriander|cilantro|basil|mint|dill|thyme|rosemary|sage|tarragon|herbs?|lemons?|limes?|oranges?|apples?|pears?|bananas?|mangos?|peach(es)?|pineapple|cherr(y|ies)|\\w*berr(y|ies)|figs?|apricots?|pomegranate|grapes?|fruit",
	],
]

const MATCHERS = RULES.map(
	([aisle, words]) => [aisle, new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, "iu")] as const,
)

/** The aisle of an ingredient's name; undefined (the app's "Other") when no rule knows it. */
export function aisleFor(name: string): string | undefined {
	return MATCHERS.find(([, words]) => words.test(name))?.[0]
}
