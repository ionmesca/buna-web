// Edge readers: backend rows (parsed by src/backend/schemas/library.ts) into the Library's types.
// A row of an unexpected shape throws here, and the query that read it shows its calm error.
import {
	activityPageSchema,
	activityRowSchema,
	type CollectionRow,
	collectionMembersPageSchema,
	collectionsListSchema,
	type ImportJobRow,
	importJobRowSchema,
	importReviewSchema,
	type LibraryRecipeRow,
	recipePageSchema,
} from "@/backend/schemas/library"
import type { ActivityItem, Collection, ImportFailureKind, ImportJob, LibraryRecipe } from "./types"

const present = <T>(value: T | null | undefined): T | undefined => value ?? undefined

const FAILURE_KINDS: ReadonlySet<string> = new Set<ImportFailureKind>([
	"unreachable",
	"no_recipe",
	"our_side",
	"client_extraction_required",
	"login_blocked",
	"needs_source_input",
	"unreadable_attachment",
])

const READINESS = new Set(["extracted", "needs_review", "cook_ready"])

function minutesOf(times: LibraryRecipeRow["times"]): number | undefined {
	if (!times) return undefined
	if (times.total) return times.total
	const sum = (times.prep ?? 0) + (times.cook ?? 0)
	return sum > 0 ? sum : undefined
}

/** The picture a card or row shows: the photo's small copy when the backend has made one, or the
 *  picture it drew from the ingredients when there is no photo. */
function cardPicture(row: { imageUrl?: string | null; thumbUrl?: string | null }) {
	const photo = present(row.imageUrl)
	const imageUrl = present(row.thumbUrl) || photo || undefined
	return { imageUrl, drawn: !photo && Boolean(imageUrl) }
}

export function readRecipe(row: LibraryRecipeRow): LibraryRecipe {
	return {
		id: row._id,
		title: row.title,
		slug: present(row.slug),
		...cardPicture(row),
		minutes: minutesOf(row.times),
		cuisine: present(row.cuisine),
		protein: present(row.primaryProtein),
		tags: row.tags ?? [],
		timesMade: row.timesMade ?? 0,
		lastMadeAt: present(row.lastMadeAt),
		addedAt: row._creationTime,
		archived: row.deletedAt !== undefined && row.deletedAt !== null,
	}
}

/** One page of `recipes:cards` / `recipes:searchPaged`, ready for `usePaginatedBackendQuery`. */
export function readRecipePage(raw: unknown): { items: LibraryRecipe[]; cursor: string | null } {
	const page = recipePageSchema.parse(raw)
	return { items: page.recipes.map(readRecipe), cursor: page.hasMore ? page.cursor : null }
}

export function readCollection(row: CollectionRow): Collection {
	return {
		id: row.id,
		name: row.name,
		isTrial: row.isTrial,
		count: row.count,
		recipeIds: row.memberRecipeIds,
		sampleTitles: row.sampleTitles,
		coverUrls: row.coverUrls,
		deletedAt: present(row.deletedAt),
	}
}

/** `collections:list`, live collections only, the trial inbox first, then by name. */
export function readCollections(raw: unknown): Collection[] {
	const result = collectionsListSchema.parse(raw)
	if (!result.ok) throw new Error(`collections:list refused: ${result.error.code}`)
	return result.collections
		.map(readCollection)
		.filter((collection) => collection.deletedAt === undefined)
		.sort((a, b) => Number(b.isTrial) - Number(a.isTrial) || a.name.localeCompare(b.name))
}

/** One page of a collection's members, as Library recipes (the member read carries a subset). */
export function readCollectionPage(raw: unknown): {
	items: LibraryRecipe[]
	cursor: string | null
} {
	const page = collectionMembersPageSchema.parse(raw)
	if (!page.ok) throw new Error(`collections:members refused: ${page.error.code}`)
	return {
		items: page.members.map((member) => ({
			id: member.recipe.id,
			title: member.recipe.title,
			...cardPicture(member.recipe),
			tags: [],
			timesMade: 0,
			addedAt: member.addedAt ?? 0,
			archived: false,
		})),
		cursor: page.hasMore ? page.cursor : null,
	}
}

function intakeOf(context: string | null | undefined): ImportJob["intake"] {
	if (!context) return undefined
	if (context === "manual_text") return "text"
	if (context === "attachment") return "attachment"
	return "url"
}

function fromRow(row: ImportJobRow): ImportJob {
	return {
		id: row._id,
		status: row.status,
		url: present(row.url),
		title: present(row.extractedData?.title) || undefined,
		recipeId: present(row.savedRecipeId ?? row.recipeId),
		error: present(row.error),
		failureKind:
			row.failureKind && FAILURE_KINDS.has(row.failureKind)
				? (row.failureKind as ImportFailureKind)
				: undefined,
		imageUrl: present(row.extractedData?.imageUrl) || undefined,
		createdAt: present(row.createdAt),
		intake: intakeOf(row.intakeContext),
		retryAttempt: present(row.retryState?.attempt),
		readiness:
			row.readiness && READINESS.has(row.readiness)
				? (row.readiness as ImportJob["readiness"])
				: undefined,
		platform: present(row.platform),
		rescued: row.webRescue?.status === "matched" && row.webRescue.foundUrl ? true : undefined,
		queued: row.status === "pending" && row.workId ? true : undefined,
	}
}

/** Edge parse of one `importJobs` row. */
export function readImportJob(raw: unknown): ImportJob {
	return fromRow(importJobRowSchema.parse(raw))
}

/** `importJobs:getVisibleJobs`: the household's active and recently failed jobs, newest first. */
export function readImportJobs(raw: unknown): ImportJob[] {
	if (!Array.isArray(raw)) throw new Error("importJobs:getVisibleJobs returned no list")
	return raw.map(readImportJob)
}

/** The job part of `importJobs:getJob` (its summary fields), as an ImportJob. */
export function readImportSummary(raw: unknown): ImportJob {
	const job = importReviewSchema.parse(raw)
	return {
		id: job.jobId,
		status: job.status,
		url: present(job.url),
		title: present(job.title) || undefined,
		recipeId: present(job.recipeId),
		error: present(job.error),
		failureKind:
			job.failureKind && FAILURE_KINDS.has(job.failureKind)
				? (job.failureKind as ImportFailureKind)
				: undefined,
		imageUrl: present(job.imageUrl) || undefined,
		createdAt: present(job.createdAt),
		intake: intakeOf(job.intakeContext),
		retryAttempt: present(job.retryState?.attempt),
		readiness:
			job.readiness && READINESS.has(job.readiness)
				? (job.readiness as ImportJob["readiness"])
				: undefined,
		platform: present(job.platform),
		rescued: job.rescuedFromUrl ? true : undefined,
		// The summary already says whether the job waits for a slot; createdAt 0 makes the rule agree.
		queued: job.waitingForSlot ? true : undefined,
	}
}

export type ImportReview = ReturnType<typeof readImportReview>

/** `importJobs:getJob`: the job, its extraction and what review should flag. */
export function readImportReview(raw: unknown) {
	const payload = importReviewSchema.parse(raw)
	return {
		jobId: payload.jobId,
		status: payload.status,
		url: present(payload.url),
		error: present(payload.error),
		readiness: present(payload.readiness),
		extracted: present(payload.extractedData),
		gaps: [...(payload.gaps ?? []), ...(payload.intelligence?.gaps ?? [])],
	}
}

/**
 * A page of the activity feed. A row with no id or no time is dropped (never given "now", which
 * would float it to the top); a missing actor reads "someone" and a missing summary "Made a
 * change", as native.
 */
export function readActivityPage(raw: unknown): { items: ActivityItem[]; cursor: string | null } {
	const page = activityPageSchema.parse(raw)
	const items = page.items.flatMap((value): ActivityItem[] => {
		const parsed = activityRowSchema.safeParse(value)
		if (!parsed.success) return []
		const row = parsed.data
		if (!row.id || typeof row.createdAt !== "number" || !Number.isFinite(row.createdAt)) return []
		return [
			{
				id: row.id,
				actor: row.actor?.trim() || "someone",
				summary: row.summary?.trim() || "Made a change",
				entityType: present(row.entityType),
				entityId: present(row.entityId),
				createdAt: row.createdAt,
				reason: row.reason?.trim() || undefined,
				runId: present(row.runId),
				canRestore: row.canRestore === true && row.entityType === "collection",
				undo: row.undo,
			},
		]
	})
	return { items, cursor: page.hasMore ? (page.cursor ?? null) : null }
}
