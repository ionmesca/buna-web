// Settings action inputs (Zod, strict). Kept apart from actions.ts so a handler can import its input
// type without importing the metadata that lazy-loads it.
import { z } from "zod/mini"
import { SETTINGS_SECTIONS } from "./sections"

const id = (what: string) => z.string().check(z.minLength(1), z.describe(what))

export const noInput = z.strictObject({})

export const inviteTokenInput = z.strictObject({
	token: id("The invite's token, from the invite list or the offer."),
})

export const preparedInviteInput = z.strictObject({
	id: id("The prepared invite's id, from the household's invites."),
})

export const safetySuggestionInput = z.strictObject({
	id: id("The suggestion's id, from Settings, under Food."),
})

export const dismissSuggestionInput = z.extend(safetySuggestionInput, {
	rule: id("What it suggests, as it stands there, so the question names it."),
})

export const householdInput = z.strictObject({
	householdId: id("The household's id, from the person's list of households."),
})

/**
 * The household a destructive question is about, fixed when it is asked. Resolving "the current
 * household" after the confirm would let another tab's switch move the write elsewhere.
 */
const askedHousehold = id("The household's id, from the Settings household page it was asked on.")

export const leaveInput = z.strictObject({ householdId: askedHousehold })

export const memberInput = z.strictObject({
	householdId: askedHousehold,
	userId: id("The member's user id, from the household's member list."),
})

export const withdrawInput = z.strictObject({
	householdId: askedHousehold,
	kind: z
		.enum(["plus", "pack"])
		.check(z.describe("plus is the Cloud Plus subscription; pack is a messages pack.")),
	purchaseId: id("The purchase's id, from the list on Settings' Plan page."),
})

export const createTokenInput = z.strictObject({
	householdId: id(
		"The household the token opens, fixed when its form opened in Settings, under Agents.",
	),
	label: z
		.string()
		.check(
			z.trim(),
			z.minLength(1),
			z.maxLength(60),
			z.describe("A name to recognise the token by later, such as the app it is for."),
		),
	access: z
		.enum(["full", "readonly"])
		.check(z.describe("full can read and change the household; readonly makes GET requests only.")),
})

export const revokeTokenInput = z.strictObject({
	tokenId: id("The token's id, from the list under Agents."),
})

export const deleteAccountInput = z.strictObject({
	confirmation: z.literal("DELETE").check(z.describe("The word DELETE, typed by the person.")),
})

export const openSectionInput = z.strictObject({
	section: z
		.enum(SETTINGS_SECTIONS)
		.check(
			z.describe(
				"Which page: you (look, units, shortcuts), account, household, food (servings, times), agents, plan (Buna Cloud); owner only: setup, keys, email.",
			),
		),
	limit: z.optional(
		z
			.enum(["messages", "imports", "recipes"])
			.check(z.describe("With plan: the allowance that ran out, so the page says what helps.")),
	),
})
