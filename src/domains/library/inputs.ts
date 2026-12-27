// Library action inputs (Zod, strict). Names and fields follow the backend's MCP tools where the job
// matches (create_collection, file_recipes, import_recipe, delete_recipe …); `reason`, which the MCP
// door requires of agents, is not asked of a person (the backend requires it only of agents).
import { z } from "zod/mini"

const collectionId = z
	.string()
	.check(z.minLength(1), z.describe("The collection's id, from list_collections."))
const recipeId = z.string().check(z.minLength(1), z.describe("The recipe's id."))
const jobId = z.string().check(z.minLength(1), z.describe("The import job's id."))
const name = z
	.string()
	.check(
		z.trim(),
		z.minLength(1),
		z.maxLength(60),
		z.describe("The collection's name, at most 60 characters, unique in the household."),
	)

export const createCollectionInput = z.strictObject({ name })
export const renameCollectionInput = z.strictObject({ collectionId, name })
export const collectionInput = z.strictObject({ collectionId })

export const fileRecipesInput = z.strictObject({
	collectionId,
	recipeIds: z
		.array(z.string().check(z.minLength(1)))
		.check(
			z.minLength(1),
			z.maxLength(200),
			z.describe("The recipes to file or unfile, at most 200."),
		),
})

/** A recipe's name in a heybuna.com address. */
export const starterRecipeInput = z.strictObject({
	slug: z
		.string()
		.check(z.regex(/^[a-z0-9-]+$/), z.describe("The recipe's name in its heybuna.com address.")),
})

export const recipeInput = z.strictObject({ id: recipeId })

const householdId = z
	.string()
	.check(z.minLength(1), z.describe("The household this is for, fixed when its form opened."))

const importFields = {
	url: z
		.optional(z.url({ protocol: /^https?$/ }).check(z.maxLength(2000)))
		.check(z.describe("The recipe page or post to import (http or https).")),
	preExtractedText: z
		.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(20_000)))
		.check(
			z.describe("The recipe as text: told, pasted, or a post's caption when the link hid it."),
		),
}

const somethingToImport = (input: { url?: string; preExtractedText?: string }) =>
	input.url !== undefined || input.preExtractedText !== undefined
const NOTHING = { message: "Give a url or the recipe text" }

/** The MCP tool's own fields (src/app/catalog.test.ts): an agent imports into the current household. */
export const importRecipeInput = z
	.strictObject(importFields)
	.check(z.refine(somethingToImport, NOTHING))

/**
 * The import sheet's own: the same fields plus the household the sheet opened in, so a switch in
 * another tab never moves what the person pasted. Kept off the MCP-named action, whose fields
 * must stay the MCP tool's.
 */
export const importIntoHouseholdInput = z
	.strictObject({
		...importFields,
		householdId,
		attachmentSessionIds: z
			.optional(z.array(z.string().check(z.minLength(1))).check(z.minLength(1), z.maxLength(5)))
			.check(z.describe("Photos or one PDF the sheet already sent, by their upload sessions.")),
	})
	.check(
		z.refine(
			(input) => somethingToImport(input) || (input.attachmentSessionIds?.length ?? 0) > 0,
			NOTHING,
		),
	)

export const importJobInput = z.strictObject({ jobId })

const lineOrigins = z.array(z.nullable(z.number().check(z.int(), z.gte(0))))

export const saveImportInput = z.strictObject({
	jobId,
	householdId: z
		.optional(householdId)
		.check(
			z.describe("The household the review opened in; omit for the person's current household."),
		),
	title: z
		.string()
		.check(z.trim(), z.minLength(1), z.maxLength(200), z.describe("The recipe's title.")),
	servings: z
		.optional(z.number().check(z.int(), z.gte(1), z.lte(100)))
		.check(z.describe("How many it serves; omit when the source did not say.")),
	ingredients: z
		.array(z.string().check(z.maxLength(500)))
		.check(
			z.minLength(1),
			z.maxLength(200),
			z.describe("Ingredient lines, quantity first, in order."),
		),
	steps: z
		.array(z.string().check(z.maxLength(5000)))
		.check(z.minLength(1), z.maxLength(100), z.describe("Step texts, in order.")),
	ingredientOrigins: z
		.optional(lineOrigins.check(z.maxLength(200)))
		.check(
			z.describe("For each ingredient line, the extracted line it came from; null for a new one."),
		),
	stepOrigins: z
		.optional(lineOrigins.check(z.maxLength(100)))
		.check(
			z.describe(
				"For each step, the extracted step it came from (keeps its timers and tip); null for a new one.",
			),
		),
})

export const noInput = z.strictObject({})
