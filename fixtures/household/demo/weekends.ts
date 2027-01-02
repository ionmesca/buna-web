// Ana's Kitchen's slower recipes, and the awkward ones a review needs: a very long title, an import
// with no method, and one recipe that is only a title. All made up for the demo.
import type { RecipeNote } from "./notation"

export const WEEKENDS: Record<string, RecipeNote> = {
	"Beef ragu with pappardelle": {
		serves: 6,
		times: [20, 120],
		skill: "medium",
		cuisine: "Italian",
		photo: "beef-ragu",
		nutrition: [690, 42, 71, 24],
		ingredients: [
			"900 g Beef shin, in large pieces",
			"2 tbsp Olive oil",
			"1 Onion, finely chopped",
			"1 Carrot, finely chopped",
			"1 Celery, finely chopped",
			"4 cloves Garlic",
			"2 tbsp Tomato puree",
			"250 ml Red wine",
			"2 tins Chopped tomatoes",
			"2 Bay leaves",
			"500 g Pappardelle",
			"60 g Parmesan",
		],
		steps: [
			{
				text: "Brown the beef well on all sides in the oil, in two batches. Lift it out.",
				uses: ["Beef shin", "Olive oil"],
				timers: [["First batch", 8]],
				equipment: ["Heavy casserole"],
				tip: "Leave it alone. It lets go of the pan when it is ready to turn.",
			},
			{
				text: "Cook the onion, carrot and celery in the same pan until soft.",
				uses: ["Onion", "Carrot", "Celery"],
				timers: [["Vegetables", 12]],
			},
			{
				text: "Add the garlic and tomato puree, then the wine, and let it bubble away.",
				uses: ["Garlic", "Tomato puree", "Red wine"],
			},
			{
				text: "Return the beef with the tomatoes and bay. Cover and cook very gently until it falls apart.",
				uses: ["Beef shin", "Chopped tomatoes", "Bay leaves"],
				timers: [["Ragu", 90]],
			},
			{
				text: "Shred the beef into the sauce. Boil the pappardelle and toss it through with a splash of its water.",
				uses: ["Pappardelle"],
				timers: [["Pappardelle", 7]],
			},
			{ text: "Serve with parmesan.", uses: ["Parmesan"] },
		],
		tips: ["Make it the day before. It freezes well for three months."],
		source: {
			url: "https://www.youtube.com/watch?v=example",
			platform: "youtube",
			label: "Sunday Sauce",
		},
		importReadiness: "cook_ready",
	},
	"Weeknight chicken pie": {
		serves: 5,
		times: [20, 50],
		skill: "medium",
		ingredients: [
			"600 g Chicken thighs, diced",
			"2 Leeks, sliced",
			"40 g Butter",
			"3 tbsp Plain flour",
			"400 ml Chicken stock",
			"100 ml Double cream",
			"1 tbsp Dijon mustard",
			"1 sheets Puff pastry",
			"1 Eggs, beaten",
		],
		steps: [
			{
				text: "Soften the leeks in the butter.",
				uses: ["Leeks", "Butter"],
				timers: [["Leeks", 8]],
			},
			{
				text: "Add the chicken and flour, then the stock a little at a time. Simmer until thick.",
				uses: ["Chicken thighs", "Plain flour", "Chicken stock"],
				timers: [["Filling", 12]],
			},
			{
				text: "Stir in the cream and mustard and tip into a pie dish.",
				uses: ["Double cream", "Dijon mustard"],
				equipment: ["Pie dish"],
			},
			{
				text: "Cover with pastry, brush with egg and bake at 200°C until deep gold.",
				uses: ["Puff pastry", "Eggs"],
				timers: [["Pie", 30]],
			},
		],
	},
	"Beef and ale stew": {
		serves: 6,
		times: [25, 155],
		skill: "medium",
		cuisine: "British",
		photo: "beef-and-ale-stew",
		ingredients: [
			"1 kg Beef shin, in chunks",
			"3 tbsp Plain flour",
			"2 Onion, sliced",
			"4 Carrot, in thick coins",
			"500 g Potatoes, halved",
			"500 ml Dark ale",
			"400 ml Beef stock",
			"1 bunch Thyme",
		],
		steps: [
			{
				text: "Toss the beef in the flour and brown it in batches.",
				uses: ["Beef shin", "Plain flour"],
				equipment: ["Heavy casserole"],
			},
			{
				text: "Soften the onions in the same pan, then pour in the ale and scrape up the brown bits.",
				uses: ["Onion", "Dark ale"],
			},
			{
				text: "Add everything except the potatoes, cover and cook at 160°C.",
				uses: ["Beef stock", "Carrot", "Thyme"],
				timers: [["In the oven", 100]],
			},
			{
				text: "Add the potatoes and cook until they are tender.",
				uses: ["Potatoes"],
				timers: [["Potatoes", 45]],
			},
		],
	},
	"Old-school lasagne": {
		serves: 8,
		times: [40, 55],
		skill: "medium",
		cuisine: "Italian",
		photo: "old-school-lasagne",
		ingredients: [
			"500 g Beef mince",
			"250 g Pork mince",
			"1 Onion",
			"1 Carrot",
			"1 Celery",
			"3 cloves Garlic",
			"2 tins Chopped tomatoes",
			"2 tbsp Tomato puree",
			"50 g Butter",
			"50 g Plain flour",
			"600 ml Whole milk",
			"1 pinch Nutmeg",
			"12 sheets Lasagne sheets",
			"250 g Mozzarella",
			"80 g Parmesan",
		],
		steps: [
			{ text: "Brown both minces hard.", uses: ["Beef mince", "Pork mince"] },
			{
				text: "Add the vegetables, garlic, puree and tomatoes and simmer.",
				uses: ["Onion", "Carrot", "Celery", "Garlic", "Tomato puree", "Chopped tomatoes"],
				timers: [["Sauce", 40]],
			},
			{
				text: "Melt the butter, stir in the flour, then whisk in the milk until smooth. Season with nutmeg.",
				uses: ["Butter", "Plain flour", "Whole milk", "Nutmeg"],
			},
			{
				text: "Layer sauce, pasta and white sauce three times. Finish with both cheeses.",
				uses: ["Lasagne sheets", "Mozzarella", "Parmesan"],
			},
			{
				text: "Bake at 190°C, then let it stand so it slices cleanly.",
				timers: [
					["Bake", 40],
					["Stand", 15],
				],
			},
		],
	},
	"Mushroom risotto": {
		serves: 3,
		times: [10, 35],
		skill: "medium",
		cuisine: "Italian",
		photo: "mushroom-risotto",
		nutrition: [540, 18, 68, 20],
		ingredients: [
			"250 g Risotto rice",
			"400 g Mushrooms, sliced",
			"1 Shallot, finely chopped",
			"150 ml White wine",
			"1 l Vegetable stock, kept hot",
			"40 g Butter",
			"50 g Parmesan",
			"3 Eggs, yolks only",
		],
		steps: [
			{
				text: "Fry the mushrooms in half the butter until they stop giving off water. Set aside.",
				uses: ["Mushrooms", "Butter"],
				timers: [["Mushrooms", 8]],
			},
			{
				text: "Soften the shallot, stir in the rice for a minute, then add the wine.",
				uses: ["Shallot", "Risotto rice", "White wine"],
			},
			{
				text: "Add the stock a ladle at a time, stirring, until the rice is tender and loose.",
				uses: ["Vegetable stock"],
				timers: [["Rice", 18]],
			},
			{
				text: "Off the heat, beat in the parmesan and the rest of the butter. Top with the mushrooms and a yolk each.",
				uses: ["Parmesan", "Butter", "Mushrooms", "Eggs"],
			},
		],
	},
	"Chicken satay skewers": {
		serves: 4,
		times: [25, 15],
		cuisine: "Indonesian",
		ingredients: [
			"600 g Chicken thighs, in strips",
			"4 tbsp Peanut butter",
			"200 ml Coconut milk",
			"2 tbsp Soy sauce",
			"1 Limes",
			"1 tsp Turmeric",
			"1 Cucumber",
		],
		steps: [
			{
				text: "Toss the chicken with half the coconut milk, the turmeric and half the soy. Thread onto skewers.",
				uses: ["Chicken thighs", "Coconut milk", "Turmeric", "Soy sauce"],
				equipment: ["8 skewers"],
			},
			{
				text: "Warm the peanut butter with the rest of the coconut milk, soy and lime juice.",
				uses: ["Peanut butter", "Limes"],
			},
			{
				text: "Grill the skewers, turning once.",
				timers: [
					["First side", 6],
					["Second side", 5],
				],
			},
			{ text: "Serve with the sauce and cucumber.", uses: ["Cucumber"] },
		],
	},
	"Margherita pizza": {
		serves: 2,
		times: [45, 15],
		skill: "medium",
		cuisine: "Italian",
		photo: "margherita-pizza",
		ingredients: [
			"# Dough",
			"300 g Bread flour",
			"1 tsp Dried yeast",
			"2 tbsp Olive oil",
			"# On top",
			"200 g Passata",
			"200 g Mozzarella",
			"1 bunch Basil",
		],
		steps: [
			"# Dough",
			{
				text: "Knead the flour, yeast, oil and 190 ml of warm water. Leave to rise.",
				uses: ["Bread flour", "Dried yeast", "Olive oil"],
				timers: [["Rise", 35]],
			},
			"# On top",
			"Heat the oven as hot as it goes with a tray inside.",
			{
				text: "Stretch two rounds and top with passata and mozzarella.",
				uses: ["Passata", "Mozzarella"],
			},
			{ text: "Bake on the hot tray. Finish with basil.", uses: ["Basil"], timers: [["Pizza", 9]] },
		],
	},
	"Tomato and bread soup": {
		serves: 4,
		times: [10, 25],
		skill: "easy",
		cuisine: "Italian",
		photo: "tomato-and-bread-soup",
		ingredients: [
			"2 tins Chopped tomatoes",
			"200 g Sourdough bread, stale and torn",
			"4 cloves Garlic",
			"600 ml Vegetable stock",
			"4 tbsp Olive oil",
			"40 g Parmesan",
		],
		steps: [
			{ text: "Warm the garlic in the oil until pale gold.", uses: ["Garlic", "Olive oil"] },
			{
				text: "Add the tomatoes and stock and simmer.",
				uses: ["Chopped tomatoes", "Vegetable stock"],
				timers: [["Simmer", 15]],
			},
			{
				text: "Stir in the bread, leave it to swell, then blend until smooth. Finish with parmesan.",
				uses: ["Sourdough bread", "Parmesan"],
				timers: [["Swell", 10]],
			},
		],
	},
	"Roast chicken and potatoes": {
		serves: 4,
		times: [15, 75],
		skill: "medium",
		ingredients: [
			"1 Whole chicken",
			"1 kg Potatoes, in chunks",
			"1 Lemon, halved",
			"1 Garlic, a whole head, halved",
			"1 bunch Thyme",
			"3 tbsp Olive oil",
			"Sea salt",
		],
		steps: [
			{
				text: "Heat the oven to 200°C. Toss the potatoes in half the oil and salt.",
				uses: ["Potatoes", "Olive oil", "Sea salt"],
			},
			{
				text: "Sit the chicken on top with the lemon, garlic and thyme inside. Rub with the rest of the oil.",
				uses: ["Whole chicken", "Lemon", "Garlic", "Thyme"],
			},
			{
				text: "Roast until the juices run clear. Rest it while the potatoes crisp.",
				timers: [
					["Roast", 70],
					["Rest", 15],
				],
			},
		],
	},
	"Slow roast lamb shoulder": {
		serves: 6,
		times: [20, 220],
		skill: "hard",
		ingredients: [
			"2 kg Lamb shoulder",
			"6 cloves Garlic",
			"1 bunch Rosemary",
			"300 ml White wine",
			"2 Onion, in wedges",
			"Sea salt",
		],
		steps: [
			{
				text: "Cut slits in the lamb and push in the garlic and rosemary. Salt it all over.",
				uses: ["Lamb shoulder", "Garlic", "Rosemary", "Sea salt"],
			},
			{
				text: "Set it on the onions, pour in the wine, cover tightly and roast at 150°C.",
				uses: ["Onion", "White wine"],
				timers: [["Covered", 195]],
			},
			{ text: "Uncover and turn the oven up to brown.", timers: [["Brown", 25]] },
		],
	},
	// Everything a layout can trip on at once: a title over two lines, and a post with no method.
	"Slow-cooked Sicilian aubergine and cherry tomato caponata with toasted almonds, mint and torn mozzarella":
		{
			serves: 4,
			ingredients: [
				"2 Aubergine, in 3 cm cubes",
				"300 g Cherry tomatoes",
				"2 tbsp Extra virgin olive oil from the green bottle, plus a little more to finish",
				"40 g Almonds, toasted",
				"125 g Mozzarella",
				"1 bunch Mint",
				"2 tbsp Red wine vinegar",
			],
			steps: [],
			source: {
				url: "https://www.instagram.com/reel/caponata-example/",
				platform: "instagram",
				authorHandle: "@nonnas.sunday.table.example",
			},
			importReadiness: "needs_review",
			importNotice: "method_missing",
		},
	// Only a title, as a hand-made recipe starts: what the Read page and Cook say when there is nothing.
	"Pizza night": { ingredients: [], steps: [] },
}
