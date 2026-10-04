/**
 * Shopping and the Pantry for "Ana's Kitchen" on the seeded lane (S4): an active list grouped by
 * aisle with lines across the store walk (one already checked), and a pantry of staples and
 * usuals. Public functions only, as the owner. Lines a recipe asks for (By recipe sections, the
 * "Already in your pantry" notice) come from the plan's sync, so they follow the plan's own seed;
 * these are the lines a person adds by hand.
 */
import type { Seeder } from "./index.ts"

const ACTOR = "e2e-seed"

const LINES = [
	{ name: "Limes", category: "produce", amount: 4 },
	{ name: "Corn tortillas", category: "bakery", amount: 8 },
	{ name: "Chicken thighs", category: "meat", amount: 800, unit: "g" },
	{ name: "Greek yoghurt", category: "dairy", amount: 250, unit: "g" },
	{ name: "Vegetable stock", category: "pantry", amount: 500, unit: "ml" },
	{ name: "Frozen peas", category: "frozen", amount: 1, unit: "bag" },
	{ name: "Kitchen paper", category: "household", checked: true },
] as const

const PANTRY = [
	{ name: "Olive oil", category: "oils", confidence: "staple" },
	{ name: "Sea salt", category: "spices", confidence: "staple" },
	{ name: "Ground cumin", category: "spices", confidence: "staple" },
	{ name: "Honey", category: "pantry", confidence: "usual" },
	{ name: "Basmati rice", category: "grains", confidence: "usual" },
] as const

export const seeder: Seeder = {
	name: "shopping",
	order: 80,
	async seed({ session, log }) {
		const { listId } = await session.mutation<{ listId: string }>(
			"shoppingLists:createOrGetActiveList",
			{ actor: ACTOR, layoutConfig: { groupBy: "category" } },
		)
		for (const line of LINES) {
			const { checked, ...fields } = { checked: false, ...line }
			const added = await session.mutation<{ itemId?: string }>("shoppingItems:addItem", {
				listId,
				actor: ACTOR,
				source: "manual",
				intent: "user",
				...fields,
			})
			if (checked && added.itemId)
				await session.mutation("shoppingItems:toggleItem", {
					itemId: added.itemId,
					checked: true,
					actor: ACTOR,
				})
		}
		await session.mutation("pantryItems:addBatch", {
			actor: ACTOR,
			items: PANTRY.map((item) => ({ ...item, source: "manual" })),
		})
		log(`${LINES.length} list lines, ${PANTRY.length} pantry items`)
	},
}
