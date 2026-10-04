/**
 * Cook's part of "Ana's Kitchen" (S7), through public functions as the signed-in owner: a Library
 * recipe with linked ingredients and two timers on one step ("Banana pancakes", cooked eleven
 * times, so Done reads "your 12th time"), and a lunch of two dishes (rice, then katsu curry) two
 * weeks out, so Plan's own week stays as Plan seeds it. Shots and the contract test open these by
 * title; specs create their own copies with a unique suffix (`cookFixtures` below).
 */
import type { Session } from "../support/backend.ts"
import type { SeedContext, Seeder } from "./index.ts"

const DAY = 86_400_000

type Created = { id: string; slug: string }

/** The Cook seed's lunch: two weeks out, inside Cook's look-around window. */
export const COOK_DAY_OFFSET = 13
/** The day the planned-cook spec puts its own lunch on. */
export const COOK_SPEC_DAY_OFFSET = 12

const ing = (raw: string, name: string, category: string, amount?: number, unit?: string) => ({
	raw,
	name,
	category,
	amount,
	unit,
})

/**
 * Cook's recipes named with `suffix` ("" for the seed), and when `lunchOn` names a day, a lunch of
 * the rice then the curry on it (one lunch a day: a spec takes a day no seed uses).
 */
export async function cookFixtures(
	session: Session,
	options: { suffix?: string; lunchOn?: string },
) {
	const suffix = options.suffix ?? ""
	const create = (fields: Record<string, unknown>) =>
		session.mutation<Created>("recipes:create", { servings: 4, ...fields })
	const pancakes = await create({
		title: `Banana pancakes${suffix}`,
		ingredients: [
			ing("3 ripe bananas", "bananas", "produce", 3),
			ing("2 eggs", "eggs", "dairy", 2),
			ing("120 g plain flour", "flour", "pantry", 120, "g"),
			ing("150 ml milk", "milk", "dairy", 150, "ml"),
			ing("1 tbsp butter", "butter", "dairy", 1, "tbsp"),
		],
		steps: [
			{ text: "Mash the bananas in a large bowl until almost smooth.", ingredientIndices: [0] },
			{
				text: "Whisk in the eggs and flour, loosen with the milk and rest for 5 minutes.",
				ingredientIndices: [1, 2, 3],
				timers: [{ id: "rest", label: "Rest the batter", durationMinutes: 5 }],
			},
			{
				text: "Cook ladlefuls in a buttered pan for 2 minutes a side.",
				ingredientIndices: [4],
				timers: [
					{ id: "side-1", label: "First side", durationMinutes: 2 },
					{ id: "side-2", label: "Second side", durationMinutes: 2 },
				],
			},
			{ text: "Stack and serve warm." },
		],
	})
	const rice = await create({
		title: `Steamed rice${suffix}`,
		ingredients: [ing("300 g jasmine rice", "rice", "pantry", 300, "g")],
		steps: [
			{ text: "Rinse the rice until the water runs clear.", ingredientIndices: [0] },
			{ text: "Simmer, covered, for 12 minutes.", timerMinutes: 12 },
			{ text: "Rest off the heat for 10 minutes." },
		],
	})
	const curry = await create({
		title: `Chicken katsu curry${suffix}`,
		ingredients: [ing("4 chicken thighs", "chicken thighs", "meat", 4)],
		steps: [
			{ text: "Coat the chicken in panko.", ingredientIndices: [0] },
			{ text: "Fry until golden.", timers: [{ id: "fry", label: "Chicken", durationMinutes: 8 }] },
			{ text: "Pour the warm curry sauce over." },
		],
	})
	if (options.lunchOn)
		await session.mutation("mealSlots:upsertCalendarSlots", {
			slots: [
				{
					date: options.lunchOn,
					mealType: "lunch",
					status: "accepted",
					dishes: [{ recipeId: rice.id }, { recipeId: curry.id }],
				},
			],
		})
	return { pancakes, rice, curry }
}

export const seeder: Seeder = {
	name: "cook",
	order: 60,
	async seed({ session, date, log }: SeedContext) {
		const { pancakes } = await cookFixtures(session, { lunchOn: date(COOK_DAY_OFFSET) })
		const now = Date.now()
		for (let n = 0; n < 11; n++)
			await session.mutation("cookLogs:createManualLog", {
				recipeId: pancakes.id,
				occurredAt: now - (n + 1) * 7 * DAY,
				idempotencyKey: `seed-cook-pancakes-${n}`,
				...(n === 0 ? { note: "Kids asked for extra blueberries" } : {}),
			})
		log("Banana pancakes (11 cooks) and a two-dish lunch")
	},
}
