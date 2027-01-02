// A long bake in three parts, written the American way (a stick, cups): the same foods come back in each
// part with other amounts, so Cook has to say which sugar it means. Made up for the demo.
import type { RecipeNote } from "./notation"

export const BAKING: Record<string, RecipeNote> = {
	"Baked lemon cheesecake": {
		serves: 12,
		times: [45, 90],
		skill: "medium",
		description: "Three parts, one tin, and a night in the fridge.",
		ingredients: [
			"# Crust",
			"1 stick Butter",
			"220 g Digestive biscuits",
			"2 tbsp Sugar",
			"# Filling",
			"800 g Cream cheese, at room temperature",
			"1.25 cups Sugar",
			"1 Lemon, zest only",
			"1 cup Soured cream",
			"2 tsp Vanilla extract",
			"4 Eggs",
			"# Blueberry sauce",
			"3 cups Blueberries",
			"2 tbsp Sugar",
			"1 tbsp Lemon juice",
			"2 tsp Cornflour",
		],
		steps: [
			"# Crust",
			"Heat the oven to 175 °C. Line the base of a 23 cm springform tin with baking paper.",
			{
				text: "Melt the butter over a medium heat and keep swirling until it smells nutty and the specks turn hazelnut brown.",
				uses: ["Butter"],
				timers: [["Butter", 4]],
				equipment: ["Small saucepan"],
				tip: "It burns in under a minute. Pour it into a bowl as soon as it is there.",
			},
			{
				text: "Blend the biscuits and sugar to fine crumbs, then work in the brown butter until it looks like wet sand.",
				uses: ["Digestive biscuits", "Sugar"],
				equipment: ["Food processor"],
			},
			{
				text: "Press the crumbs into the tin and bake until the edge is a shade darker. Leave it to cool.",
				timers: [["Crust", 10]],
			},
			"# Filling",
			{
				text: "Turn the oven down to 150 °C. Beat the cream cheese with a mixer on low until it is just smooth.",
				uses: ["Cream cheese"],
			},
			{
				text: "Rub the lemon zest into the sugar with your fingers, then beat it into the cream cheese with the soured cream and vanilla.",
				uses: ["Sugar", "Lemon", "Soured cream", "Vanilla extract"],
			},
			{
				text: "Add the eggs one at a time, each one gone before the next. Pour it over the crust and tap the tin on the counter to bring up the bubbles.",
				uses: ["Eggs"],
			},
			{
				text: "Bake until the edge is pale gold and the middle still has a slight wobble.",
				timers: [["Cheesecake", 80]],
			},
			{
				text: "Turn the oven off, open the door a crack and leave the cake inside. Then chill it overnight.",
				timers: [["Cooling", 60]],
			},
			"# Blueberry sauce",
			{
				text: "Simmer the blueberries with the sugar and lemon juice until about half of them have burst.",
				uses: ["Blueberries", "Sugar", "Lemon juice"],
				timers: [["Blueberries", 8]],
			},
			{
				text: "Stir the cornflour into a spoon of cold water, add it, and simmer for a minute until the sauce coats a spoon.",
				uses: ["Cornflour"],
				timers: [["Sauce", 1]],
			},
			"Let the sauce cool. Take the cake out of its tin and spoon the sauce over.",
		],
		kitchenTools: [
			{
				key: "springform-tin",
				name: "Springform tin",
				size: { value: [23], unit: "cm" },
				needed: true,
				steps: [0],
			},
			{ key: "saucepan", name: "Saucepan", needed: false, steps: [1] },
			{ key: "food-processor", name: "Food processor", needed: true, steps: [2] },
			{ key: "mixer", name: "Mixer", needed: true, steps: [4] },
		],
		tips: ["Everything cold comes out of the fridge an hour before, or the filling goes lumpy."],
	},
}
