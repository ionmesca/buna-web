// Ana's Kitchen's Plan around a given day: a cooked breakfast and a planned dinner today, the agent's
// suggestions ahead (with alternatives), a dinner of two dishes, a skipped night, an empty second
// week and a dinner party in week three; behind, cooked, skipped and one meal nobody marked.
// Recipes have no photos on purpose: photoless recipes show their plate.
import type { FakeDb } from "../../src/backend/fake"
import type { SeededHousehold } from "./index"

const RECIPES = {
	soup: ["Lentil and squash soup", 35],
	tacos: ["Fish tacos", 30],
	rice: ["Mexican red rice", 25],
	salmon: ["Miso glazed salmon", 30],
	tofu: ["Crispy tofu bowl", 25],
	ragu: ["Beef ragu with pappardelle", 140],
	bowl: ["Charred broccoli grain bowl", 30],
	pasta: ["Pesto pasta salad", 20],
	yoghurt: ["Yoghurt and berry bowls", 5],
	chicken: ["Roast chicken and potatoes", 90],
	lamb: ["Slow roast lamb shoulder", 240],
	pizza: ["Pizza night", 45],
} as const
export type PlanRecipe = keyof typeof RECIPES

export type PlanSlot =
	| "pastSkipped"
	| "pastCooked"
	| "yesterdayLunch"
	| "yesterdayDinner"
	| "todayBreakfast"
	| "todayDinner"
	| "tomorrowDinner"
	| "twoDishDinner"
	| "skippedAhead"
	| "suggestedAhead"
	| "weekThree"

export interface SeededPlan {
	recipes: Record<PlanRecipe, string>
	slots: Record<PlanSlot, string>
}

const shift = (day: string, n: number) => {
	const [y, m, d] = day.split("-").map(Number)
	const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12))
	date.setUTCDate(date.getUTCDate() + n)
	return date.toISOString().slice(0, 10)
}

export function seedPlan(db: FakeDb, { householdId }: SeededHousehold, today: string): SeededPlan {
	const recipes = {} as Record<PlanRecipe, string>
	for (const [key, [title, total]] of Object.entries(RECIPES)) {
		recipes[key as PlanRecipe] = db.insert("recipes", {
			householdId,
			title,
			slug: title.toLowerCase().replace(/\s+/g, "-"),
			times: { total },
			timesMade: key === "soup" ? 4 : 0,
			...(key === "soup" ? { lastMadeAt: Date.parse(`${shift(today, -9)}T18:00:00Z`) } : {}),
		})
	}
	let dish = 0
	const slot = (
		offset: number,
		mealType: string,
		status: string,
		dishes: Array<{ recipe: PlanRecipe; status?: string }>,
		extra: Record<string, unknown> = {},
	) => {
		const stored = dishes.map((d) => {
			dish += 1
			return { dishId: `seed${dish}`, recipeId: recipes[d.recipe], status: d.status }
		})
		return db.insert("mealSlots", {
			householdId,
			date: shift(today, offset),
			mealType,
			status,
			dishes: stored,
			recipeId: stored.length === 1 ? stored[0]?.recipeId : undefined,
			alternatives: [],
			...extra,
		})
	}
	const alts = (...keys: PlanRecipe[]) => ({
		alternatives: keys.map((key, rank) => ({
			recipeId: recipes[key],
			rank,
			reason:
				rank === 0 ? "Lighter after two rich dinners." : "Uses what is already in the fridge.",
		})),
	})
	const slots: Record<PlanSlot, string> = {
		pastSkipped: slot(-3, "dinner", "skipped", [{ recipe: "pizza" }]),
		pastCooked: slot(-2, "dinner", "cooked", [{ recipe: "ragu" }]),
		yesterdayLunch: slot(-1, "lunch", "cooked", [{ recipe: "bowl" }]),
		yesterdayDinner: slot(-1, "dinner", "accepted", [{ recipe: "chicken" }]),
		todayBreakfast: slot(0, "breakfast", "cooked", [{ recipe: "yoghurt" }]),
		todayDinner: slot(0, "dinner", "accepted", [{ recipe: "soup" }], alts("salmon", "tofu")),
		tomorrowDinner: slot(1, "dinner", "proposed", [{ recipe: "salmon" }], {
			...alts("tofu", "pasta"),
			contextReason: "Something quick on a busy evening.",
		}),
		twoDishDinner: slot(2, "dinner", "accepted", [{ recipe: "tacos" }, { recipe: "rice" }]),
		skippedAhead: slot(3, "dinner", "skipped", [{ recipe: "bowl" }]),
		suggestedAhead: slot(4, "dinner", "proposed", [{ recipe: "pasta" }]),
		weekThree: slot(16, "dinner", "accepted", [{ recipe: "lamb" }]),
	}
	return { recipes, slots }
}
