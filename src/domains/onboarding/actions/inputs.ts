// Onboarding action inputs (Zod, strict). They live under actions/ because Onboarding is a lazy room:
// only its index.ts and actions/ may load with the first chunk (scripts/check-dist.ts).
import { z } from "zod"

const DATE = /^\d{4}-\d{2}-\d{2}$/

const person = z
	.object({
		name: z.string().trim().min(1).max(40).describe("First name, as the household says it."),
		note: z.string().trim().max(200).optional().describe("One thing worth remembering about them."),
	})
	.strict()

const pick = z
	.object({
		item: z
			.string()
			.trim()
			.min(1)
			.max(60)
			.describe('An EU allergen name ("Tree nuts") or a food in the person\'s own words.'),
		who: z
			.string()
			.trim()
			.min(1)
			.max(40)
			.describe('"Everyone", or the name of one person from people.'),
	})
	.strict()

export const setUpHouseholdInput = z
	.object({
		people: z
			.array(person)
			.min(1)
			.max(24)
			.describe("Everyone at the table, the person setting up first. Its length is the headcount."),
		keepOff: z
			.array(pick)
			.max(40)
			.optional()
			.describe("Allergies and foods to keep off, for everyone or for one person."),
	})
	.strict()
	.refine(
		(input) => {
			const names = new Set(input.people.map((p) => p.name.toLowerCase()))
			return (input.keepOff ?? []).every(
				(p) => p.who === "Everyone" || names.has(p.who.toLowerCase()),
			)
		},
		{ message: 'Each keepOff "who" must be "Everyone" or a name from people.', path: ["keepOff"] },
	)

const fromDate = z
	.string()
	.regex(DATE)
	.optional()
	.describe("First day, YYYY-MM-DD in the household's calendar. Defaults to today.")

export const suggestFirstMealsInput = z
	.object({
		headcount: z.number().int().min(1).max(24).describe("How many people eat these meals."),
		keepOff: z
			.array(pick)
			.max(40)
			.optional()
			.describe("What the table keeps off; every pick applies, since everyone eats these meals."),
		fromDate,
		days: z
			.number()
			.int()
			.min(1)
			.max(21)
			.optional()
			.describe("How many days to suggest. Defaults to 3."),
	})
	.strict()

export const planMyMealsInput = z
	.object({
		recommendationIds: z
			.array(z.string().min(1))
			.min(1)
			.max(21)
			.describe("The suggested meals to plan, by card id, in the order to add them."),
	})
	.strict()

export const skipOnboardingInput = z.object({ fromDate }).strict()
