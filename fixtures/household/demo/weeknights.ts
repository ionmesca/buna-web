// Ana's Kitchen's quick recipes, written out in full. Titles match the ones the Plan, Library and
// Chat seeds already use (../plan.ts, ../library.ts, ../chat.ts). Every recipe here is made up for
// the demo. Some are odd on purpose; those say why.
import type { RecipeNote } from "./notation"

export const WEEKNIGHTS: Record<string, RecipeNote> = {
	"Red lentil dal": {
		description:
			"Soft red lentils in coconut milk, with fried halloumi on top. One pan for the dal, one for the cheese.",
		serves: 4,
		times: [10, 30],
		skill: "easy",
		cuisine: "Indian",
		photo: "red-lentil-dal",
		nutrition: [420, 21, 52, 14],
		ingredients: [
			"250 g Red lentils, rinsed until the water runs clear",
			"1 Onion, finely chopped",
			"3 cloves Garlic, sliced",
			"20 g Ginger, grated",
			"2 tbsp Butter",
			"1 tsp Ground cumin",
			"1 tsp Turmeric",
			"400 ml Coconut milk",
			"200 g Halloumi, cubed",
			"1 bunch Coriander",
			"Sea salt",
		],
		steps: [
			{
				text: "Melt half the butter in a deep pan and soften the onion until golden at the edges.",
				uses: ["Butter", "Onion"],
				timers: [["Soften the onion", 8]],
				equipment: ["Deep pan"],
			},
			{
				text: "Stir in the garlic, ginger, cumin and turmeric for a minute, until the kitchen smells of it.",
				uses: ["Garlic", "Ginger", "Ground cumin", "Turmeric"],
			},
			{
				text: "Add the lentils, coconut milk and 500 ml of water. Simmer gently, stirring now and then, until the lentils collapse.",
				uses: ["Red lentils", "Coconut milk"],
				timers: [["Simmer the dal", 20]],
				tip: "Too thick? Loosen it with a splash from the kettle.",
			},
			{
				text: "Fry the halloumi in the rest of the butter until crisp on two sides.",
				uses: ["Halloumi", "Butter"],
				timers: [["Halloumi", 4]],
				equipment: ["Frying pan"],
			},
			{
				text: "Season the dal, then top with the halloumi and coriander.",
				uses: ["Sea salt", "Coriander"],
			},
		],
		allergens: { contains: ["milk"], mayContain: ["mustard"] },
		tips: [
			"It thickens overnight. Leftovers make a good filling for flatbreads.",
			"Mia likes it without the coriander, so put that on the table.",
		],
		source: { url: "https://www.example.com/recipes/red-lentil-dal", label: "Weeknight Pantry" },
	},
	Shakshuka: {
		serves: 3,
		times: [10, 25],
		skill: "easy",
		cuisine: "Middle Eastern",
		photo: "shakshuka",
		nutrition: [310, 16, 22, 17],
		ingredients: [
			"2 tbsp Olive oil",
			"1 Onion, sliced",
			"1 Red pepper, sliced",
			"3 cloves Garlic, sliced",
			"1 tsp Smoked paprika",
			"1 tsp Ground cumin",
			"2 tins Chopped tomatoes",
			"5 Eggs",
			"1 bunch Parsley, chopped",
		],
		steps: [
			{
				text: "Cook the onion and pepper in the oil until soft and sweet.",
				uses: ["Olive oil", "Onion", "Red pepper"],
				timers: [["Onion and pepper", 10]],
				equipment: ["Wide lidded pan"],
			},
			{
				text: "Add the garlic, paprika and cumin and stir for a minute.",
				uses: ["Garlic", "Smoked paprika", "Ground cumin"],
			},
			{
				text: "Tip in the tomatoes and simmer until you can draw a line through the sauce.",
				uses: ["Chopped tomatoes"],
				timers: [["Simmer the sauce", 10]],
			},
			{
				text: "Make five wells, crack in the eggs, cover and cook until the whites are just set.",
				uses: ["Eggs"],
				timers: [["Eggs", 5]],
				tip: "The yolks keep cooking off the heat.",
			},
			{ text: "Scatter with parsley and take the pan to the table.", uses: ["Parsley"] },
		],
		tips: ["Good bread matters more than the spices."],
	},
	"Lemon farfalle": {
		serves: 3,
		times: [5, 15],
		skill: "easy",
		cuisine: "Italian",
		nutrition: [510, 17, 74, 16],
		ingredients: [
			"300 g Farfalle",
			"1 Lemon, zest and juice",
			"40 g Butter",
			"50 g Parmesan, finely grated",
			"100 g Rocket",
			"Black pepper",
		],
		steps: [
			{
				text: "Boil the farfalle in well-salted water. Save a mug of the water before you drain it.",
				uses: ["Farfalle"],
				timers: [["Farfalle", 11]],
			},
			{
				text: "Melt the butter with the lemon zest, then whisk in a ladle of pasta water and the parmesan until glossy.",
				uses: ["Butter", "Lemon", "Parmesan"],
			},
			{
				text: "Toss the pasta through the sauce with the lemon juice, rocket and plenty of pepper.",
				uses: ["Farfalle", "Lemon", "Rocket", "Black pepper"],
			},
		],
	},
	"Miso salmon": {
		serves: 2,
		times: [10, 20],
		skill: "easy",
		cuisine: "Japanese",
		ingredients: [
			"2 Salmon fillets",
			"2 tbsp Miso paste",
			"1 tbsp Honey",
			"1 tbsp Soy sauce",
			"150 g Basmati rice",
			"2 Pak choi, halved",
			"1 tsp Sesame seeds",
		],
		steps: [
			{
				text: "Heat the grill to high. Mix the miso, honey and soy and spread it over the salmon.",
				uses: ["Miso paste", "Honey", "Soy sauce", "Salmon fillets"],
			},
			{ text: "Cook the rice.", uses: ["Basmati rice"], timers: [["Rice", 12]] },
			{
				text: "Grill the salmon until the glaze blisters. Steam the pak choi over the rice for the last 3 minutes.",
				uses: ["Salmon fillets", "Pak choi"],
				timers: [
					["Salmon", 8],
					["Pak choi", 3],
				],
			},
			{ text: "Serve with the sesame seeds on top.", uses: ["Sesame seeds"] },
		],
	},
	"Miso glazed salmon": {
		serves: 3,
		times: [10, 20],
		cuisine: "Japanese",
		photo: "glazed-salmon",
		ingredients: [
			"3 Salmon fillets",
			"3 tbsp Miso paste",
			"1 tbsp Honey",
			"200 g Basmati rice",
			"1 Cucumber, in ribbons",
		],
		steps: [
			{
				text: "Brush the salmon with the miso and honey and leave it while the oven heats to 200°C.",
				uses: ["Salmon fillets", "Miso paste", "Honey"],
			},
			{
				text: "Roast until it flakes at the thickest part.",
				uses: ["Salmon fillets"],
				timers: [["Salmon", 12]],
			},
			{ text: "Serve over rice with the cucumber.", uses: ["Basmati rice", "Cucumber"] },
		],
		source: { url: "https://www.example.com/miso-glazed-salmon", label: "Small Kitchen Notes" },
	},
	"Pea and mint soup": {
		serves: 4,
		times: [5, 20],
		skill: "easy",
		ingredients: [
			"1 Onion, chopped",
			"2 tbsp Olive oil",
			"600 g Frozen peas",
			"800 ml Vegetable stock",
			"1 bunch Mint",
			"4 tbsp Greek yoghurt",
		],
		steps: [
			{
				text: "Soften the onion in the oil without colouring it.",
				uses: ["Onion", "Olive oil"],
				timers: [["Onion", 8]],
			},
			{
				text: "Add the peas and stock and bring to a simmer.",
				uses: ["Frozen peas", "Vegetable stock"],
				timers: [["Simmer", 5]],
			},
			{ text: "Blend with the mint until completely smooth.", uses: ["Mint"] },
			{ text: "Serve with a spoonful of yoghurt.", uses: ["Greek yoghurt"] },
		],
	},
	"Greek salad": {
		serves: 4,
		times: [15, 0],
		skill: "easy",
		cuisine: "Greek",
		photo: "greek-salad",
		ingredients: [
			"4 Tomatoes, in wedges",
			"1 Cucumber, in chunks",
			"1 Red onion, finely sliced",
			"1 tin White beans, drained",
			"200 g Feta",
			"80 g Kalamata olives",
			"3 tbsp Olive oil",
			"1 tbsp Red wine vinegar",
			"1 tsp Dried oregano",
		],
		steps: [
			{
				text: "Toss the tomatoes, cucumber, onion, beans and olives with the oil and vinegar.",
				uses: [
					"Tomatoes",
					"Cucumber",
					"Red onion",
					"White beans",
					"Kalamata olives",
					"Olive oil",
					"Red wine vinegar",
				],
			},
			{ text: "Crumble over the feta and oregano.", uses: ["Feta", "Dried oregano"] },
		],
	},
	// Amounts in cups and pounds, so the units switch has something to convert.
	"Buttermilk pancakes": {
		serves: 4,
		times: [10, 15],
		skill: "easy",
		photo: "buttermilk-pancakes",
		ingredients: [
			"2 cups Plain flour",
			"2 tbsp Sugar",
			"2 tsp Baking powder",
			"2 cups Buttermilk",
			"2 Eggs",
			"3 tbsp Butter, melted",
			"1 cup Blueberries",
		],
		steps: [
			{
				text: "Whisk the flour, sugar and baking powder.",
				uses: ["Plain flour", "Sugar", "Baking powder"],
				equipment: ["Large bowl", "Whisk"],
			},
			{
				text: "Beat the buttermilk, eggs and butter, then fold into the flour until just combined. Lumps are fine.",
				uses: ["Buttermilk", "Eggs", "Butter"],
				tip: "Overmixing makes them tough.",
			},
			{
				text: "Fry ladlefuls until bubbles hold on top, then flip.",
				timers: [
					["First side", 2],
					["Second side", 1],
				],
				equipment: ["Non-stick frying pan"],
			},
			{ text: "Stack and serve with the blueberries.", uses: ["Blueberries"] },
		],
	},
	"Fish tacos": {
		serves: 3,
		times: [15, 15],
		skill: "easy",
		cuisine: "Mexican",
		photo: "fish-tacos",
		nutrition: [480, 34, 46, 18],
		ingredients: [
			"500 g Cod fillets",
			"8 Corn tortillas",
			"0.5 Red cabbage, shredded",
			"3 Limes",
			"250 g Greek yoghurt",
			"1 bunch Coriander",
			"1 Avocado, sliced",
			"1 tsp Smoked paprika",
		],
		steps: [
			{
				text: "Toss the cabbage with the juice of two limes and a pinch of salt and leave it to soften.",
				uses: ["Red cabbage", "Limes"],
			},
			{
				text: "Rub the cod with paprika and fry until it flakes.",
				uses: ["Cod fillets", "Smoked paprika"],
				timers: [["Cod", 6]],
			},
			{ text: "Warm the tortillas in a dry pan.", uses: ["Corn tortillas"] },
			{
				text: "Build at the table: yoghurt, cabbage, cod, avocado, coriander and the last lime.",
				uses: ["Greek yoghurt", "Red cabbage", "Cod fillets", "Avocado", "Coriander", "Limes"],
			},
		],
	},
	"Mexican red rice": {
		serves: 4,
		times: [5, 20],
		skill: "easy",
		photo: "mexican-red-rice",
		ingredients: [
			"250 g Basmati rice",
			"1 tin Chopped tomatoes",
			"1 Onion, quartered",
			"2 cloves Garlic",
			"2 tbsp Olive oil",
			"400 ml Vegetable stock",
		],
		steps: [
			{
				text: "Blend the tomatoes, onion and garlic until smooth.",
				uses: ["Chopped tomatoes", "Onion", "Garlic"],
			},
			{
				text: "Toast the rice in the oil until it turns chalky white.",
				uses: ["Basmati rice", "Olive oil"],
				timers: [["Toast the rice", 4]],
			},
			{
				text: "Pour in the tomato and stock, cover, and cook without lifting the lid.",
				uses: ["Vegetable stock"],
				timers: [
					["Rice", 15],
					["Rest", 5],
				],
			},
		],
	},
	"Crispy tofu bowl": {
		serves: 2,
		times: [10, 15],
		skill: "medium",
		photo: "crispy-tofu-bowl",
		ingredients: [
			"400 g Firm tofu, crumbled",
			"2 tbsp Gochujang",
			"1 tbsp Soy sauce",
			"150 g Basmati rice",
			"100 g Edamame",
			"1 Carrot, in matchsticks",
			"1 Cucumber, in matchsticks",
			"1 Limes, in wedges",
		],
		steps: [
			{ text: "Cook the rice.", uses: ["Basmati rice"], timers: [["Rice", 12]] },
			{
				text: "Fry the tofu hard, without stirring much, until the edges are brown.",
				uses: ["Firm tofu"],
				timers: [["Tofu", 8]],
			},
			{
				text: "Stir in the gochujang and soy and cook until sticky.",
				uses: ["Gochujang", "Soy sauce"],
			},
			{
				text: "Serve over the rice with the edamame, carrot, cucumber and lime.",
				uses: ["Edamame", "Carrot", "Cucumber", "Limes"],
			},
		],
	},
	"Lentil and squash soup": {
		serves: 4,
		times: [10, 25],
		skill: "easy",
		photo: "squash-soup",
		nutrition: [290, 14, 44, 6],
		ingredients: [
			"1 Butternut squash, peeled and cubed",
			"150 g Red lentils",
			"1 Onion, chopped",
			"2 cloves Garlic",
			"1 tsp Ground cumin",
			"1 l Vegetable stock",
			"2 tbsp Olive oil",
		],
		steps: [
			{
				text: "Soften the onion in the oil, then stir in the garlic and cumin.",
				uses: ["Onion", "Olive oil", "Garlic", "Ground cumin"],
				timers: [["Onion", 6]],
			},
			{
				text: "Add the squash, lentils and stock and simmer until everything is soft.",
				uses: ["Butternut squash", "Red lentils", "Vegetable stock"],
				timers: [["Simmer", 18]],
			},
			"Blend half and stir it back in, so it is thick but still has bite.",
		],
	},
	"Charred broccoli grain bowl": {
		serves: 2,
		times: [10, 20],
		skill: "easy",
		ingredients: [
			"1 Broccoli, in florets",
			"150 g Quinoa",
			"2 tbsp Tahini",
			"1 Lemon",
			"100 g Feta",
			"30 g Almonds, chopped",
		],
		steps: [
			{ text: "Simmer the quinoa.", uses: ["Quinoa"], timers: [["Quinoa", 15]] },
			{
				text: "Char the broccoli in a very hot dry pan.",
				uses: ["Broccoli"],
				timers: [["Broccoli", 8]],
			},
			{
				text: "Loosen the tahini with lemon juice and water and dress everything. Finish with feta and almonds.",
				uses: ["Tahini", "Lemon", "Feta", "Almonds"],
			},
		],
	},
	// An import whose post gave ingredients without amounts: Buna estimated them, and says so.
	"Pesto pasta salad": {
		serves: 4,
		times: [5, 15],
		skill: "easy",
		cuisine: "Italian",
		ingredients: [
			"~350 g Farfalle",
			"~4 tbsp Pesto",
			"~200 g Cherry tomatoes, halved",
			"~125 g Mozzarella, torn",
			"~50 g Rocket",
		],
		steps: [
			{ text: "Boil the pasta for 11 minutes, then rinse it cold.", uses: ["Farfalle"] },
			{
				text: "Fold through the pesto, tomatoes, mozzarella and rocket.",
				uses: ["Pesto", "Cherry tomatoes", "Mozzarella", "Rocket"],
			},
		],
		source: {
			url: "https://www.instagram.com/p/pesto-pasta-example/",
			platform: "instagram",
			authorHandle: "@lunchbox.example",
		},
		importReadiness: "needs_review",
		importNotice: "amounts_estimated",
	},
	"Yoghurt and berry bowls": {
		serves: 2,
		times: [5, 0],
		skill: "easy",
		photo: "yoghurt-and-berry-bowls",
		ingredients: [
			"300 g Greek yoghurt",
			"60 g Rolled oats",
			"150 g Raspberries",
			"1 Peach, sliced",
			"1 tbsp Honey",
		],
		steps: [
			{
				text: "Stir the oats and half the raspberries into the yoghurt.",
				uses: ["Greek yoghurt", "Rolled oats", "Raspberries"],
			},
			{
				text: "Top with the peach, the rest of the raspberries and the honey.",
				uses: ["Peach", "Raspberries", "Honey"],
			},
		],
	},
	// The post listed ingredients only, so Buna wrote the steps.
	"Lentil curry": {
		serves: 4,
		times: [10, 25],
		skill: "easy",
		cuisine: "Indian",
		photo: "lentil-curry",
		ingredients: [
			"1 cup Red lentils",
			"1 tin Coconut milk",
			"1 Onion, chopped",
			"1 tbsp Curry powder",
			"1 bunch Coriander",
		],
		steps: [
			{
				text: "Soften the onion with the curry powder for 5 minutes.",
				uses: ["Onion", "Curry powder"],
			},
			{
				text: "Add the lentils and coconut milk and simmer for 20 minutes.",
				uses: ["Red lentils", "Coconut milk"],
				timers: [["Simmer", 20]],
			},
			{ text: "Finish with the coriander.", uses: ["Coriander"] },
		],
		source: {
			url: "https://www.tiktok.com/@example/video/1",
			platform: "tiktok",
			authorHandle: "@one.pan.example",
		},
		importReadiness: "needs_review",
		importNotice: "steps_written",
	},
}
