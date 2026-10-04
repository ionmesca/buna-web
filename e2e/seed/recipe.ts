/**
 * The Read page's part of "Ana's Kitchen" (S6): the three recipes of fixtures/household/recipe.ts,
 * through public functions as the signed-in owner. A cooked, rated stew with history, a photoless
 * import still under review with no stated servings, and an archived risotto; plus the pantry
 * staples "still need" matches against. Specs open them by slug (`/recipes/lemony-chickpea-stew`).
 */
import type { Seeder } from "./index.ts"

const DAY = 86_400_000

type Created = { id: string; slug: string }

export const seeder: Seeder = {
	name: "recipe read",
	order: 10,
	async seed({ session, log }) {
		const now = Date.now()
		const stew = await session.mutation<Created>("recipes:create", {
			title: "Lemony chickpea stew",
			imageUrl: "/art/plates/soup-lipline-onion.webp",
			servings: 4,
			times: { prep: 10, cook: 25, total: 35 },
			ingredients: [
				{ raw: "2 tbsp olive oil", name: "olive-oil", amount: 2, unit: "tbsp", category: "pantry" },
				{ raw: "1 onion, diced", name: "onion", amount: 1, notes: "diced", category: "produce" },
				{ raw: "3 garlic cloves", name: "garlic", amount: 3, unit: "cloves", category: "produce" },
				{
					raw: "2 cans chickpeas",
					name: "chickpeas",
					amount: 2,
					unit: "cans",
					notes: "drained and rinsed",
					category: "pantry",
				},
				{ raw: "1 cup vegetable stock", name: "vegetable-stock", amount: 1, unit: "cup" },
				{ raw: "200 g spinach", name: "spinach", amount: 200, unit: "g", category: "produce" },
				{ raw: "1 lemon", name: "lemon", amount: 1, category: "produce" },
				{ raw: "Salt", name: "salt", category: "pantry" },
			],
			steps: [
				{
					text: "Warm the olive oil in a wide pot and soften the onion with a pinch of salt.",
					timerMinutes: 6,
					ingredientIndices: [0, 1, 7],
				},
				{
					text: "Add the garlic and stir for a minute, until it smells sweet.",
					ingredientIndices: [2],
				},
				{
					text: "Tip in the chickpeas and stock, then simmer until slightly thickened.",
					timerMinutes: 15,
					ingredientIndices: [3, 4],
				},
				{
					text: "Stir in the spinach until it wilts, then finish with lemon juice and zest.",
					ingredientIndices: [5, 6],
				},
			],
			tips: ["Mash a few chickpeas against the pot for a creamier stew."],
			source: { url: "https://example.com/lemony-chickpea-stew", label: "Weeknight Pantry" },
			sourceMeta: { platform: "blog" },
		})
		await session.mutation("cookLogs:createManualLog", {
			recipeId: stew.id,
			occurredAt: now - 30 * DAY,
			metadata: { sentiment: "up" },
			idempotencyKey: "seed-stew-30",
		})
		await session.mutation("cookLogs:createManualLog", {
			recipeId: stew.id,
			occurredAt: now - 12 * DAY,
			note: "Mia asked for seconds",
			idempotencyKey: "seed-stew-12",
		})
		const soup = await session.mutation<Created>("recipes:create", {
			title: "Tomato soup with toast",
			importReadiness: "needs_review",
			times: { total: 40 },
			ingredients: [
				{ raw: "800 g tomatoes", name: "tomato", amount: 800, unit: "g", category: "produce" },
				{ raw: "2 tbsp butter", name: "butter", amount: 2, unit: "tbsp", category: "dairy" },
				{ raw: "4 slices bread", name: "bread", amount: 4, unit: "slices", category: "bakery" },
			],
			steps: [
				{ text: "Roast the tomatoes until they slump.", timerMinutes: 25 },
				{ text: "Blend with the butter and season. Toast the bread to serve alongside." },
			],
			source: { url: "https://www.instagram.com/p/example" },
			sourceMeta: { platform: "instagram", authorHandle: "@soupnights" },
		})
		const risotto = await session.mutation<Created>("recipes:create", {
			title: "Mushroom risotto",
			servings: 2,
			ingredients: [{ raw: "150 g rice", name: "arborio-rice", amount: 150, unit: "g" }],
			steps: [{ text: "Stir, and keep stirring." }],
		})
		await session.mutation("recipes:remove", { id: risotto.id })
		for (const name of ["Olive oil", "Salt", "Garlic"])
			await session.mutation("pantryItems:addItem", {
				name: name.toLowerCase(),
				displayName: name,
				confidence: "staple",
			})
		log(`recipes ${stew.slug}, ${soup.slug}, ${risotto.slug} (archived)`)
	},
}
