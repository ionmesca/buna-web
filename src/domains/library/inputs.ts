// Library action inputs (Zod, strict). Names and fields follow the backend's MCP tools where the job
// matches (create_collection, file_recipes, import_recipe, delete_recipe …); `reason`, which the MCP
// door requires of agents, is not asked of a person (the backend requires it only of agents).
import { z } from "zod"

const collectionId = z.string().min(1).describe("The collection's id, from list_collections.")
const recipeId = z.string().min(1).describe("The recipe's id.")
const jobId = z.string().min(1).describe("The import job's id.")
const name = z
	.string()
	.trim()
	.min(1)
	.max(60)
	.describe("The collection's name, at most 60 characters, unique in the household.")

export const createCollectionInput = z.object({ name }).strict()
export const renameCollectionInput = z.object({ collectionId, name }).strict()
export const collectionInput = z.object({ collectionId }).strict()

export const fileRecipesInput = z
	.object({
		collectionId,
		recipeIds: z
			.array(z.string().min(1))
			.min(1)
			.max(200)
			.describe("The recipes to file or unfile, at most 200."),
	})
	.strict()

export const recipeInput = z.object({ id: recipeId }).strict()

const householdId = z
	.string()
	.min(1)
	.describe("The household this is for, fixed when its form opened.")

const importFields = {
	url: z
		.url({ protocol: /^https?$/ })
		.max(2000)
		.optional()
		.describe("The recipe page or post to import (http or https)."),
	preExtractedText: z
		.string()
		.trim()
		.min(1)
		.max(20_000)
		.optional()
		.describe("The recipe as text: told, pasted, or a post's caption when the link hid it."),
}

const somethingToImport = (input: { url?: string; preExtractedText?: string }) =>
	input.url !== undefined || input.preExtractedText !== undefined
const NOTHING = { message: "Give a url or the recipe text" }

/** The MCP tool's own fields (src/app/catalog.test.ts): an agent imports into the current household. */
export const importRecipeInput = z.object(importFields).strict().refine(somethingToImport, NOTHING)

/**
 * The import sheet's own: the same fields plus the household the sheet opened in, so a switch in
 * another tab never moves what the person pasted. Kept off the MCP-named action, whose fields
 * must stay the MCP tool's.
 */
export const importIntoHouseholdInput = z
	.object({ ...importFields, householdId })
	.strict()
	.refine(somethingToImport, NOTHING)

export const importJobInput = z.object({ jobId }).strict()

const lineOrigins = z.array(z.number().int().min(0).nullable())

export const saveImportInput = z
	.object({
		jobId,
		householdId: householdId
			.optional()
			.describe("The household the review opened in; omit for the person's current household."),
		title: z.string().trim().min(1).max(200).describe("The recipe's title."),
		servings: z
			.number()
			.int()
			.min(1)
			.max(100)
			.optional()
			.describe("How many it serves; omit when the source did not say."),
		ingredients: z
			.array(z.string().max(500))
			.min(1)
			.max(200)
			.describe("Ingredient lines, quantity first, in order."),
		steps: z.array(z.string().max(5000)).min(1).max(100).describe("Step texts, in order."),
		ingredientOrigins: lineOrigins
			.max(200)
			.optional()
			.describe("For each ingredient line, the extracted line it came from; null for a new one."),
		stepOrigins: lineOrigins
			.max(100)
			.optional()
			.describe(
				"For each step, the extracted step it came from (keeps its timers and tip); null for a new one.",
			),
	})
	.strict()

export const noInput = z.object({}).strict()
