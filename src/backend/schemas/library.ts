// Edge parse for Library reads whose backend return is `v.any()` or loosely typed (loose: unknown
// fields pass, missing optional ones default). Shapes follow the backend source
// (recipes.ts `list` lean rows, collections.ts `list`/`members`, importJobs.ts `getVisibleJobs`
// raw rows and `getJob`'s review payload) and native's CookbookDTO / ImportModels. S5 owns it.
import { z } from "zod"

const optionalNumber = z.number().nullish()
const optionalString = z.string().nullish()

/** One recipe as the Library grid reads it (`recipes:list` with `lean: true`, or a full row). */
export const libraryRecipeSchema = z.looseObject({
	_id: z.string(),
	_creationTime: z.number(),
	slug: optionalString,
	title: z.string(),
	imageUrl: optionalString,
	cuisine: optionalString,
	times: z
		.looseObject({ prep: optionalNumber, cook: optionalNumber, total: optionalNumber })
		.nullish(),
	tags: z.array(z.string()).nullish(),
	timesMade: optionalNumber,
	lastMadeAt: optionalNumber,
	deletedAt: optionalNumber,
})

export type LibraryRecipeRow = z.output<typeof libraryRecipeSchema>

/** A page of `recipes:list` or `recipes:searchPaged`. */
export const recipePageSchema = z.object({
	recipes: z.array(libraryRecipeSchema),
	hasMore: z.boolean(),
	cursor: z.string().nullable(),
})

export const collectionRowSchema = z.looseObject({
	id: z.string(),
	name: z.string(),
	isTrial: z.boolean().default(false),
	count: z.number().default(0),
	memberRecipeIds: z.array(z.string()).default([]),
	sampleTitles: z.array(z.string()).default([]),
	coverUrls: z.array(z.string()).default([]),
	deletedAt: optionalNumber,
})

export type CollectionRow = z.output<typeof collectionRowSchema>

/** `collections:list`: `{ ok: true, collections }`, or the in-band refusal envelope. */
export const collectionsListSchema = z.union([
	z.object({ ok: z.literal(true), collections: z.array(collectionRowSchema) }),
	z.object({
		ok: z.literal(false),
		error: z.looseObject({ code: z.string(), message: z.string() }),
	}),
])

/** One page of `collections:members`, newest member first. */
export const collectionMembersPageSchema = z.union([
	z.object({
		ok: z.literal(true),
		members: z.array(
			z.looseObject({
				recipeId: z.string(),
				addedAt: optionalNumber,
				recipe: z.looseObject({ id: z.string(), title: z.string(), imageUrl: optionalString }),
			}),
		),
		cursor: z.string().nullable(),
		hasMore: z.boolean(),
	}),
	z.object({
		ok: z.literal(false),
		error: z.looseObject({ code: z.string(), message: z.string() }),
	}),
])

export const importStatusSchema = z.enum([
	"pending",
	"extracting",
	"review",
	"saved",
	"failed",
	"cancelled",
])

const gapSchema = z.looseObject({
	code: z.string(),
	detail: optionalString,
	target: optionalString,
})

/** The extracted recipe a job holds once it reaches review (`extractedRecipeValidator`). */
export const extractedRecipeSchema = z.looseObject({
	title: z.string().default(""),
	description: optionalString,
	ingredients: z.array(z.string()).nullish(),
	steps: z.array(z.union([z.string(), z.looseObject({ text: z.string().default("") })])).nullish(),
	times: z
		.looseObject({ prep: optionalNumber, cook: optionalNumber, total: optionalNumber })
		.nullish(),
	servings: optionalNumber,
	imageUrl: optionalString,
	sourceUrl: optionalString,
	sourceLabel: optionalString,
	sourceMeta: z.looseObject({ platform: optionalString, authorHandle: optionalString }).nullish(),
	confidence: z
		.looseObject({
			fields: z.looseObject({}).nullish(),
			ingredients: z.array(z.number()).nullish(),
			steps: z.array(z.number()).nullish(),
		})
		.nullish(),
	unresolved: z.array(z.looseObject({ kind: z.string(), reason: z.string() })).nullish(),
})

export type ExtractedRecipe = z.output<typeof extractedRecipeSchema>

/** One `importJobs` row as `getVisibleJobs` returns it (the raw document). */
export const importJobRowSchema = z.looseObject({
	_id: z.string(),
	_creationTime: z.number(),
	status: importStatusSchema,
	url: optionalString,
	sourceName: optionalString,
	platform: optionalString,
	error: optionalString,
	failureKind: optionalString,
	readiness: optionalString,
	extractedData: z.looseObject({ title: optionalString, imageUrl: optionalString }).nullish(),
	recipeId: optionalString,
	savedRecipeId: optionalString,
	attachedToJobId: optionalString,
	retryState: z.looseObject({ attempt: optionalNumber }).nullish(),
	createdAt: optionalNumber,
	settledAt: optionalNumber,
	intakeContext: optionalString,
	preExtractedText: optionalString,
	gaps: z.array(gapSchema).nullish(),
	workId: optionalString,
	webRescue: z.looseObject({ status: optionalString, foundUrl: optionalString }).nullish(),
})

export type ImportJobRow = z.output<typeof importJobRowSchema>

/** `importJobs:getJob`: the job summary plus everything review shows. */
export const importReviewSchema = z.looseObject({
	jobId: z.string(),
	status: importStatusSchema,
	url: z.string().nullish(),
	title: z.string().nullish(),
	platform: optionalString,
	readiness: optionalString,
	failureKind: optionalString,
	error: optionalString,
	gaps: z.array(gapSchema).nullish(),
	extractedData: extractedRecipeSchema.nullish(),
	intelligence: z.looseObject({ gaps: z.array(gapSchema).nullish() }).nullish(),
	imageUrl: optionalString,
	recipeId: optionalString,
	rescuedFromUrl: optionalString,
	waitingForSlot: z.boolean().nullish(),
	retryState: z.looseObject({ attempt: optionalNumber }).nullish(),
	createdAt: optionalNumber,
	intakeContext: optionalString,
})

export type ImportReviewPayload = z.output<typeof importReviewSchema>

/** What `importJobs:createJob` answers: a new or joined job, a saved twin, or a refusal. */
export const createJobResultSchema = z.union([
	z.looseObject({
		outcome: z.enum(["created", "duplicate", "attached"]),
		jobId: z.string(),
	}),
	z.looseObject({ outcome: z.literal("exists"), recipeId: z.string(), slug: optionalString }),
	z.looseObject({
		outcome: z.enum(["paused", "rate_limited"]),
		code: z.string(),
		message: z.string(),
	}),
])

export type CreateJobResult = z.output<typeof createJobResultSchema>

/** One `activityFeed:getHouseholdActivity` row (the audit log and cook log, merged newest first). */
export const activityRowSchema = z.looseObject({
	id: optionalString,
	actor: optionalString,
	summary: optionalString,
	entityType: optionalString,
	entityId: optionalString,
	createdAt: optionalNumber,
	reason: optionalString,
	runId: optionalString,
	canRestore: z.boolean().nullish(),
})

/** A page of the activity feed; rows are checked one by one, so an odd row costs only itself. */
export const activityPageSchema = z.looseObject({
	items: z.array(z.unknown()),
	hasMore: z.boolean().nullish(),
	cursor: optionalString,
})
