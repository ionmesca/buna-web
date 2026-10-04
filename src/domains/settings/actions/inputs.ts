// Settings action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it.
import { z } from "zod"
import { SETTINGS_SECTIONS } from "./sections"

const id = (what: string) => z.string().min(1).describe(what)

export const noInput = z.object({}).strict()

export const inviteTokenInput = z
	.object({ token: id("The invite's token, from the invite list or the offer.") })
	.strict()

export const householdInput = z
	.object({ householdId: id("The household's id, from the person's list of households.") })
	.strict()

/**
 * The household a destructive question is about, fixed when it is asked. Resolving "the current
 * household" after the confirm would let another tab's switch move the write elsewhere.
 */
const askedHousehold = id("The household's id, from the Settings household page it was asked on.")

export const leaveInput = z.object({ householdId: askedHousehold }).strict()

export const memberInput = z
	.object({
		householdId: askedHousehold,
		userId: id("The member's user id, from the household's member list."),
	})
	.strict()

export const createTokenInput = z
	.object({
		householdId: id(
			"The household the token opens, fixed when its form opened on the Settings connected apps page.",
		),
		label: z
			.string()
			.trim()
			.min(1)
			.max(60)
			.describe("A name to recognise the token by later, such as the app it is for."),
		access: z
			.enum(["full", "readonly"])
			.describe("full can read and change the household; readonly makes GET requests only."),
	})
	.strict()

export const revokeTokenInput = z
	.object({ tokenId: id("The token's id, from the connected apps list.") })
	.strict()

export const deleteAccountInput = z
	.object({
		confirmation: z.literal("DELETE").describe("The word DELETE, typed by the person."),
	})
	.strict()

export const openSectionInput = z
	.object({
		section: z
			.enum(SETTINGS_SECTIONS)
			.describe(
				"Which part: general, keyboard, account, household, preferences, connected-apps; setup, keys or email for the owner only.",
			),
	})
	.strict()
