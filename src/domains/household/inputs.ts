// Household action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it. update_household's fields are a subset of
// the MCP tool's (same names and JSON types; src/app/catalog.test.ts checks).
import { z } from "zod"

const wholeNumber = (min: number, max: number) =>
	z.number().min(min).max(max).refine(Number.isInteger, "Use a whole number.")

export const updateHouseholdInput = z
	.object({
		name: z.string().trim().min(1).max(80).optional().describe("The household's name."),
		defaultServings: wholeNumber(1, 20)
			.optional()
			.describe("How many people a plan or recipe serves unless told otherwise, 1 to 20."),
		schedule: z
			.object({
				weeknightMaxMinutes: wholeNumber(5, 600)
					.optional()
					.describe("Most minutes to spend cooking on a weeknight."),
				weekendMaxMinutes: wholeNumber(5, 600)
					.optional()
					.describe("Most minutes to spend cooking on a weekend day."),
			})
			.strict()
			.optional()
			.describe("Cooking time limits. Durations only; there is no dinner time."),
	})
	.strict()
	.refine(
		(input) =>
			input.name !== undefined ||
			input.defaultServings !== undefined ||
			input.schedule?.weeknightMaxMinutes !== undefined ||
			input.schedule?.weekendMaxMinutes !== undefined,
		"Change at least one thing.",
	)

export const setMeasurementSystemInput = z
	.object({
		measurementSystem: z
			.enum(["metric", "us"])
			.describe("metric (g, kg, ml, l) or us (oz, lb, cups, fl oz)."),
	})
	.strict()

export const skipEmailSetupInput = z
	.object({
		skipped: z
			.boolean()
			.describe(
				"true marks email as skipped (invites stay links you share); false brings the step back.",
			),
	})
	.strict()

export const hideSetupCardInput = z
	.object({
		hidden: z.boolean().describe("true hides the setup card on Plan; false shows it again."),
	})
	.strict()
