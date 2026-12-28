// Edge parse for Library reads whose backend return is `v.any()` or loosely typed (loose: unknown
// fields pass, missing optional ones default). Shapes follow the backend source
// (recipes.ts `cards`, collections.ts `list`/`members`, importJobs.ts `getVisibleJobs`
// raw rows and `getJob`'s review payload) and native's CookbookDTO / ImportModels. S5 owns it.
import { z } from "zod/mini"

const optionalNumber = z.nullish(z.number())
const optionalString = z.nullish(z.string())

/** One recipe as the Library grid reads it (`recipes:cards`, or a full row). */
export const libraryRecipeSchema = z.looseObject({
	_id: z.string(),
	_creationTime: z.number(),
	slug: optionalString,
	title: z.string(),
	imageUrl: optionalString,
	/** A small copy of imageUrl for grids and lists (backend recipeThumbs.ts), when one exists. */
	thumbUrl: optionalString,
	cuisine: optionalString,
	/** What it is mainly made of; a backend from before Dec 2026 leaves it out. */
	primaryProtein: optionalString,
	times: z.nullish(
		z.looseObject({ prep: optionalNumber, cook: optionalNumber, total: optionalNumber }),
	),
	tags: z.nullish(z.array(z.string())),
	timesMade: optionalNumber,
	lastMadeAt: optionalNumber,
	deletedAt: optionalNumber,
})

export type LibraryRecipeRow = z.output<typeof libraryRecipeSchema>

/** A page of `recipes:cards` or `recipes:searchPaged`. */
export const recipePageSchema = z.object({
	recipes: z.array(libraryRecipeSchema),
	hasMore: z.boolean(),
	cursor: z.nullable(z.string()),
})

export const collectionRowSchema = z.looseObject({
	id: z.string(),
	name: z.string(),
	isTrial: z._default(z.boolean(), false),
	count: z._default(z.number(), 0),
	memberRecipeIds: z._default(z.array(z.string()), []),
	sampleTitles: z._default(z.array(z.string()), []),
	coverUrls: z._default(z.array(z.string()), []),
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
				recipe: z.looseObject({
					id: z.string(),
					title: z.string(),
					imageUrl: optionalString,
					thumbUrl: optionalString,
				}),
			}),
		),
		cursor: z.nullable(z.string()),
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
	title: z._default(z.string(), ""),
	description: optionalString,
	ingredients: z.nullish(z.array(z.string())),
	steps: z.nullish(
		z.array(z.union([z.string(), z.looseObject({ text: z._default(z.string(), "") })])),
	),
	times: z.nullish(
		z.looseObject({ prep: optionalNumber, cook: optionalNumber, total: optionalNumber }),
	),
	servings: optionalNumber,
	imageUrl: optionalString,
	sourceUrl: optionalString,
	sourceLabel: optionalString,
	sourceMeta: z.nullish(z.looseObject({ platform: optionalString, authorHandle: optionalString })),
	confidence: z.nullish(
		z.looseObject({
			fields: z.nullish(z.looseObject({})),
			ingredients: z.nullish(z.array(z.number())),
			steps: z.nullish(z.array(z.number())),
		}),
	),
	unresolved: z.nullish(z.array(z.looseObject({ kind: z.string(), reason: z.string() }))),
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
	extractedData: z.nullish(z.looseObject({ title: optionalString, imageUrl: optionalString })),
	recipeId: optionalString,
	savedRecipeId: optionalString,
	attachedToJobId: optionalString,
	retryState: z.nullish(z.looseObject({ attempt: optionalNumber })),
	createdAt: optionalNumber,
	settledAt: optionalNumber,
	intakeContext: optionalString,
	preExtractedText: optionalString,
	gaps: z.nullish(z.array(gapSchema)),
	workId: optionalString,
	webRescue: z.nullish(z.looseObject({ status: optionalString, foundUrl: optionalString })),
})

export type ImportJobRow = z.output<typeof importJobRowSchema>

/** `importJobs:getJob`: the job summary plus everything review shows. */
export const importReviewSchema = z.looseObject({
	jobId: z.string(),
	status: importStatusSchema,
	url: z.nullish(z.string()),
	title: z.nullish(z.string()),
	platform: optionalString,
	readiness: optionalString,
	failureKind: optionalString,
	error: optionalString,
	gaps: z.nullish(z.array(gapSchema)),
	extractedData: z.nullish(extractedRecipeSchema),
	intelligence: z.nullish(z.looseObject({ gaps: z.nullish(z.array(gapSchema)) })),
	imageUrl: optionalString,
	recipeId: optionalString,
	rescuedFromUrl: optionalString,
	waitingForSlot: z.nullish(z.boolean()),
	retryState: z.nullish(z.looseObject({ attempt: optionalNumber })),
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
	canRestore: z.nullish(z.boolean()),
	/** On a line a person's own agent left in a self-hosted Buna: whether Undo still can, or did. */
	undo: z.catch(z.optional(z.enum(["can", "done", "gone"])), undefined),
})

/** A page of the activity feed; rows are checked one by one, so an odd row costs only itself. */
export const activityPageSchema = z.looseObject({
	items: z.array(z.unknown()),
	hasMore: z.nullish(z.boolean()),
	cursor: optionalString,
})
