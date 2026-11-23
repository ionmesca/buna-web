// Onboarding action inputs (Zod, strict). They live under actions/ because Onboarding is a lazy room:
// only its index.ts and actions/ may load with the first chunk (scripts/check-dist.ts).
import { z } from "zod/mini"

const DATE = /^\d{4}-\d{2}-\d{2}$/

const person = z.strictObject({
	name: z
		.string()
		.check(
			z.trim(),
			z.minLength(1),
			z.maxLength(40),
			z.describe("First name, as the household says it."),
		),
	note: z
		.optional(z.string().check(z.trim(), z.maxLength(200)))
		.check(z.describe("One thing worth remembering about them.")),
})

const pick = z.strictObject({
	item: z
		.string()
		.check(
			z.trim(),
			z.minLength(1),
			z.maxLength(60),
			z.describe('An EU allergen name ("Tree nuts") or a food in the person\'s own words.'),
		),
	who: z
		.string()
		.check(
			z.trim(),
			z.minLength(1),
			z.maxLength(40),
			z.describe('"Everyone", or the name of one person from people.'),
		),
})

export const setUpHouseholdInput = z
	.strictObject({
		people: z
			.array(person)
			.check(
				z.minLength(1),
				z.maxLength(24),
				z.describe(
					"Everyone at the table, the person setting up first. Its length is the headcount.",
				),
			),
		keepOff: z
			.optional(z.array(pick).check(z.maxLength(40)))
			.check(z.describe("Allergies and foods to keep off, for everyone or for one person.")),
	})
	.check(
		z.refine(
			(input) => {
				const names = new Set(input.people.map((p) => p.name.toLowerCase()))
				return (input.keepOff ?? []).every(
					(p) => p.who === "Everyone" || names.has(p.who.toLowerCase()),
				)
			},
			{
				message: 'Each keepOff "who" must be "Everyone" or a name from people.',
				path: ["keepOff"],
			},
		),
	)

const fromDate = z
	.optional(z.string().check(z.regex(DATE)))
	.check(z.describe("First day, YYYY-MM-DD in the household's calendar. Defaults to today."))

export const suggestFirstMealsInput = z.strictObject({
	headcount: z
		.number()
		.check(z.int(), z.gte(1), z.lte(24), z.describe("How many people eat these meals.")),
	keepOff: z
		.optional(z.array(pick).check(z.maxLength(40)))
		.check(
			z.describe("What the table keeps off; every pick applies, since everyone eats these meals."),
		),
	fromDate,
	days: z
		.optional(z.number().check(z.int(), z.gte(1), z.lte(21)))
		.check(z.describe("How many days to suggest. Defaults to 3.")),
})

export const planMyMealsInput = z.strictObject({
	recommendationIds: z
		.array(z.string().check(z.minLength(1)))
		.check(
			z.minLength(1),
			z.maxLength(21),
			z.describe("The suggested meals to plan, by card id, in the order to add them."),
		),
})

export const skipOnboardingInput = z.strictObject({ fromDate })
