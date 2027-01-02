// Onboarding action inputs (Zod, strict). They live under actions/ because Onboarding is a lazy room:
// only its index.ts and actions/ may load with the first chunk (scripts/check-dist.ts).
import { z } from "zod/mini"

const DATE = /^\d{4}-\d{2}-\d{2}$/

const name = z.string().check(z.trim(), z.minLength(1), z.maxLength(30))
/** Somebody here may have a longer one. */
const named = z.string().check(z.trim(), z.minLength(1))
const taste = z.string().check(z.trim(), z.minLength(1), z.maxLength(60))
/** Also an agent's guess, in all its words: "severe allergy to peanuts, carries an EpiPen, …". */
const food = z.string().check(z.trim(), z.minLength(1), z.maxLength(200))
const foods = z.array(food).check(z.maxLength(20))
const key = z.string().check(z.minLength(1))
/** As the kitchen gives them, however long an agent wrote them. */
const known = z.array(key)
const dishes = z.optional(known.check(z.minLength(1), z.maxLength(24)))

const fromDate = z
	.optional(z.string().check(z.regex(DATE)))
	.check(z.describe("First evening, YYYY-MM-DD in the household's calendar. Defaults to today."))

export const setUpKitchenInput = z.strictObject({
	people: z
		.array(
			z.strictObject({
				key: z.optional(key),
				name: named,
				addFoods: z.optional(foods),
				removeFoods: z.optional(known),
			}),
		)
		.check(
			z.minLength(1),
			z.maxLength(24),
			z.describe(
				"Who eats here, you first. key: theirs in the kitchen. addFoods: what they can't eat ([]: nothing). removeFoods: fine after all.",
			),
		),
	gone: z
		.optional(z.array(key))
		.check(z.describe("Who doesn't eat here any more, by key. Everyone else stays.")),
	seen: z
		.optional(z.array(z.strictObject({ who: z.string(), what: z.string() })))
		.check(z.describe("The assumed allergies they were shown. Any other stays a question.")),
})

export const chooseDinnersInput = z.strictObject({
	dishKeys: dishes.check(
		z.describe("The dishes they would eat, in order. Left out, Buna suggests three."),
	),
	leaveOut: dishes.check(
		z.describe("Without dishKeys: dinners the agent had planned that they turned down, by key."),
	),
	fromDate,
	oneEvening: z
		.optional(z.boolean())
		.check(
			z.describe(
				"With one dish: for the evening of fromDate, or not at all. The other dinners stay.",
			),
		),
})

export const changePersonInput = z.strictObject({
	key: key.check(z.describe("The person, by key.")),
	name: z.optional(name).check(z.describe("What everyone calls them.")),
	picture: z
		.optional(z.string().check(z.regex(/^[a-z0-9-]{1,40}$/)))
		.check(z.describe("One of Buna's pictures, by name, such as rabbit.")),
	addFoods: z.optional(foods).check(z.describe("Foods they can't eat, on top of those known.")),
	removeFoods: z.optional(known).check(z.describe("Foods that are fine for them after all.")),
	removeRules: z
		.optional(known.check(z.minLength(1)))
		.check(z.describe("Rules in somebody's own words that no longer hold, word for word.")),
})

export const removePersonInput = z.strictObject({
	key: key.check(z.describe("The person, by key. Never the one who is signed in.")),
})

export const keepHabitInput = z.strictObject({
	key: key.check(z.describe("The like or the guess, by key.")),
	keep: z.boolean().check(z.describe("False drops it, true brings it back.")),
})

const tastes = z.optional(z.array(taste).check(z.minLength(1), z.maxLength(12)))

export const addTastesInput = z
	.strictObject({
		likes: tastes.check(z.describe("What they like to eat, in their own words.")),
		dislikes: tastes.check(z.describe("What they'd rather not eat, in their own words.")),
	})
	.check(z.refine(({ likes, dislikes }) => Boolean(likes ?? dislikes), "Say at least one."))

export const skipOnboardingInput = z.strictObject({ fromDate })
