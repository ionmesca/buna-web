/**
 * The Plan's part of Ana's Kitchen (S3), the same Plan as the fake lane's fixture
 * (fixtures/household/plan.ts): a cooked breakfast and a planned dinner today, the agent's
 * suggestions ahead with alternatives, a dinner of two dishes, a skipped night, an empty second
 * week (save what other packages add) and a dinner party in week three; behind, cooked, skipped and
 * yesterday's two-dish dinner that nobody marked. Written through public functions, no model calls.
 */
import type { SeedContext, Seeder } from "./index.ts"

const RECIPES = {
	soup: ["Lentil and squash soup", 35, undefined],
	tacos: ["Fish tacos", 30, "Mexican"],
	rice: ["Mexican red rice", 25, undefined],
	salmon: ["Miso glazed salmon", 30, "Japanese"],
	tofu: ["Crispy tofu bowl", 25, undefined],
	ragu: ["Beef ragu with pappardelle", 140, "Italian"],
	bowl: ["Charred broccoli grain bowl", 30, undefined],
	pasta: ["Pesto pasta salad", 20, "Italian"],
	yoghurt: ["Yoghurt and berry bowls", 5, undefined],
	chicken: ["Roast chicken and potatoes", 90, undefined],
	lamb: ["Slow roast lamb shoulder", 240, undefined],
	pizza: ["Pizza night", 45, undefined],
} as const
type Key = keyof typeof RECIPES

type Upserted = { success: boolean; slotIds: Array<{ slotId?: string }> }

async function createRecipes(ctx: SeedContext): Promise<Record<Key, string>> {
	const ids = {} as Record<Key, string>
	for (const [key, [title, total, cuisine]] of Object.entries(RECIPES)) {
		const created = await ctx.session.mutation<{ id: string }>("recipes:create", {
			title,
			servings: 3,
			times: { total },
			...(cuisine ? { cuisine } : {}),
			ingredients: [{ raw: "2 onions" }, { raw: "1 tbsp olive oil" }],
			steps: [{ text: "Soften the onions in the oil." }, { text: "Finish and serve." }],
			actor: "e2e-seed",
		})
		ids[key as Key] = created.id
	}
	return ids
}

export const seeder: Seeder = {
	name: "plan",
	order: 40,
	async seed(ctx) {
		const recipes = await createRecipes(ctx)
		const alts = (...keys: Key[]) =>
			keys.map((key, rank) => ({
				recipeId: recipes[key],
				rank,
				reason:
					rank === 0 ? "Lighter after two rich dinners." : "Uses what is already in the fridge.",
			}))
		type Meal = {
			offset: number
			mealType: "breakfast" | "lunch" | "dinner"
			dishes: Key[]
			status?: "proposed"
			alternatives?: ReturnType<typeof alts>
			contextReason?: string
			decide?: "cook" | "skip"
		}
		const meals: Meal[] = [
			{ offset: -3, mealType: "dinner", dishes: ["pizza"], decide: "skip" },
			{ offset: -2, mealType: "dinner", dishes: ["ragu"], decide: "cook" },
			{ offset: -1, mealType: "lunch", dishes: ["bowl"], decide: "cook" },
			{ offset: -1, mealType: "dinner", dishes: ["chicken", "rice"] },
			{ offset: 0, mealType: "breakfast", dishes: ["yoghurt"], decide: "cook" },
			{ offset: 0, mealType: "dinner", dishes: ["soup"], alternatives: alts("salmon", "tofu") },
			{
				offset: 1,
				mealType: "dinner",
				dishes: ["salmon"],
				status: "proposed",
				alternatives: alts("tofu", "pasta"),
				contextReason: "Something quick on a busy evening.",
			},
			{ offset: 2, mealType: "dinner", dishes: ["tacos", "rice"] },
			{ offset: 3, mealType: "dinner", dishes: ["bowl"], decide: "skip" },
			{ offset: 4, mealType: "dinner", dishes: ["pasta"], status: "proposed" },
			{ offset: 16, mealType: "dinner", dishes: ["lamb"] },
		]
		for (const meal of meals) {
			const written = await ctx.session.mutation<Upserted>("mealSlots:upsertCalendarSlots", {
				actor: "e2e-seed",
				slots: [
					{
						date: ctx.date(meal.offset),
						mealType: meal.mealType,
						status: meal.status ?? "accepted",
						dishes: meal.dishes.map((key) => ({ recipeId: recipes[key] })),
						...(meal.alternatives ? { alternatives: meal.alternatives } : {}),
						...(meal.contextReason ? { contextReason: meal.contextReason } : {}),
					},
				],
			})
			const slotId = written.slotIds[0]?.slotId
			if (!written.success || !slotId)
				throw new Error(`plan seed: ${meal.mealType} on ${ctx.date(meal.offset)} was not written`)
			if (meal.decide)
				await ctx.session.mutation("mealSlots:setSlotStatus", {
					slotId,
					action: meal.decide,
					actor: "e2e-seed",
				})
		}
		ctx.log(`${Object.keys(recipes).length} recipes, ${meals.length} meals`)
	},
}
