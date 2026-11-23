// Household action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it. update_household's fields are a subset of
// the MCP tool's (same names and JSON types; src/app/catalog.test.ts checks).
import { z } from "zod/mini"

const wholeNumber = (min: number, max: number) =>
	z.number().check(z.gte(min), z.lte(max), z.refine(Number.isInteger, "Use a whole number."))

export const updateHouseholdInput = z
	.strictObject({
		name: z
			.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(80)))
			.check(z.describe("The household's name.")),
		defaultServings: z
			.optional(wholeNumber(1, 20))
			.check(z.describe("How many people a plan or recipe serves unless told otherwise, 1 to 20.")),
		schedule: z
			.optional(
				z.strictObject({
					weeknightMaxMinutes: z
						.optional(wholeNumber(5, 600))
						.check(z.describe("Most minutes to spend cooking on a weeknight.")),
					weekendMaxMinutes: z
						.optional(wholeNumber(5, 600))
						.check(z.describe("Most minutes to spend cooking on a weekend day.")),
				}),
			)
			.check(z.describe("Cooking time limits. Durations only; there is no dinner time.")),
	})
	.check(
		z.refine(
			(input) =>
				input.name !== undefined ||
				input.defaultServings !== undefined ||
				input.schedule?.weeknightMaxMinutes !== undefined ||
				input.schedule?.weekendMaxMinutes !== undefined,
			"Change at least one thing.",
		),
	)

export const setMeasurementSystemInput = z.strictObject({
	measurementSystem: z
		.enum(["metric", "us"])
		.check(z.describe("metric (g, kg, ml, l) or us (oz, lb, cups, fl oz).")),
})

export const skipEmailSetupInput = z.strictObject({
	skipped: z
		.boolean()
		.check(
			z.describe(
				"true marks email as skipped (invites stay links you share); false brings the step back.",
			),
		),
})

export const hideSetupCardInput = z.strictObject({
	hidden: z.boolean().check(z.describe("true hides the setup card on Plan; false shows it again.")),
})
