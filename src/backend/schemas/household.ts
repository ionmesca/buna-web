// Edge parse for the household reads whose backend return is `v.any()` or loosely typed (loose:
// unknown fields pass, missing optional ones default). Shapes follow native's HouseholdModels.swift
// and the backend's households.ts / householdMembers.ts. The app reads these before its first screen;
// members and invites are in household-people.ts. Owner: S10.
import { z } from "zod/mini"

export const roleSchema = z.catch(z.enum(["owner", "member"]), "member")

/** `households:getHousehold`: the slice the web reads. The backend coerces a missing system to metric. */
export const householdDocSchema = z.nullable(
	z.looseObject({
		householdId: z.string(),
		name: z.string(),
		defaultServings: z.optional(z.number()),
		displayLanguage: z.optional(z.string()),
		measurementSystem: z.catch(z.optional(z.enum(["metric", "us"])), undefined),
		schedule: z.optional(
			z.looseObject({
				weeknightMaxMinutes: z.optional(z.number()),
				weekendMaxMinutes: z.optional(z.number()),
			}),
		),
		updatedAt: z.optional(z.number()),
	}),
)

export type HouseholdDoc = z.output<typeof householdDocSchema>

/** One row of `householdMembers:listHouseholdsForUser` (`[]` for a person with no household). */
export const householdSummarySchema = z.looseObject({
	householdId: z.string(),
	name: z.string(),
	role: roleSchema,
	isDefault: z._default(z.boolean(), false),
})

export const householdSummariesSchema = z.array(householdSummarySchema)

export type HouseholdSummary = z.output<typeof householdSummarySchema>
