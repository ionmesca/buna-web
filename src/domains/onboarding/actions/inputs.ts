// Onboarding action inputs (Zod, strict). They live under actions/ because Onboarding is a lazy room:
// only its index.ts and actions/ may load with the first chunk (scripts/check-dist.ts).
import { z } from "zod/mini"

const DATE = /^\d{4}-\d{2}-\d{2}$/

const name = z.string().check(z.trim(), z.minLength(1), z.maxLength(30))
const food = z.string().check(z.trim(), z.minLength(1), z.maxLength(60))
const foods = z.array(food).check(z.maxLength(20))

const fromDate = z
	.optional(z.string().check(z.regex(DATE)))
	.check(z.describe("First evening, YYYY-MM-DD in the household's calendar. Defaults to today."))

export const setUpKitchenInput = z.strictObject({
	people: z
		.array(
			z.strictObject({
				name,
				was: z.optional(name),
				addFoods: z.optional(foods),
				removeFoods: z.optional(foods),
			}),
		)
		.check(
			z.minLength(1),
			z.maxLength(24),
			z.describe(
				"Everyone who eats here, you first. addFoods: what they can't eat ([]: nothing). removeFoods: fine after all. was: the name they had here.",
			),
		),
})

export const chooseDinnersInput = z.strictObject({
	dishKeys: z
		.optional(z.array(z.string().check(z.minLength(1))).check(z.minLength(1), z.maxLength(24)))
		.check(z.describe("The dishes they would eat, in order. Left out, Buna suggests three.")),
	leaveOut: z
		.optional(z.array(z.string().check(z.minLength(1))).check(z.minLength(1), z.maxLength(24)))
		.check(
			z.describe("Without dishKeys: dinners the agent had planned that they turned down, by key."),
		),
	fromDate,
})

export const changePersonInput = z.strictObject({
	key: z.string().check(z.minLength(1), z.describe("The person, by key.")),
	name: z.optional(name).check(z.describe("What everyone calls them.")),
	picture: z
		.optional(z.string().check(z.regex(/^[a-z0-9-]{1,40}$/)))
		.check(z.describe("One of Buna's pictures, by name, such as rabbit.")),
	addFoods: z.optional(foods).check(z.describe("Foods they can't eat, on top of those known.")),
	removeFoods: z.optional(foods).check(z.describe("Foods that are fine for them after all.")),
	removeRules: z
		.optional(z.array(z.string().check(z.minLength(1))).check(z.minLength(1)))
		.check(z.describe("Rules in somebody's own words that no longer hold, word for word.")),
})

export const keepHabitInput = z.strictObject({
	key: z.string().check(z.minLength(1), z.describe("The like or the guess, by key.")),
	keep: z.boolean().check(z.describe("False drops it, true brings it back.")),
})

const tastes = z.optional(z.array(food).check(z.minLength(1), z.maxLength(12)))

export const addTastesInput = z
	.strictObject({
		likes: tastes.check(z.describe("What they like to eat, in their own words.")),
		dislikes: tastes.check(z.describe("What they'd rather not eat, in their own words.")),
	})
	.check(z.refine(({ likes, dislikes }) => Boolean(likes ?? dislikes), "Say at least one."))

export const skipOnboardingInput = z.strictObject({ fromDate })
