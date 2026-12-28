// Library reads. Every list is live; the Library pages through `recipes:cards` (small rows, archived
// included for the Archived shelf) and keeps loading every page in the background, because native's
// local search, filters and shelves work over the whole library (a page size is never a wall).
import { useEffect } from "react"
import {
	api,
	type Id,
	type Loadable,
	type Paged,
	type PagedSpec,
	querySpec,
	remembered,
	useBackendQuery,
	usePaginatedBackendQuery,
	useSession,
} from "@/backend"
import { latestImports } from "./latest-imports"
import {
	type ImportReview,
	readCollectionPage,
	readCollections,
	readImportJobs,
	readImportReview,
	readImportSummary,
	readRecipePage,
} from "./reads"
import type { Collection, ImportJob, LibraryRecipe } from "./types"

/** Recipes per page: a multiple of the 2, 3, 4 and 6 column grids. */
export const LIBRARY_PAGE = 48

/**
 * After the first page, the rest of the Library in one read: cards are small (about 300 bytes),
 * and search, filters and counts need every recipe, so one 500-row read replaces a chain of
 * 48-row reads that each waited for the last (the iPhone app reads 500 at once). 500 is the
 * backend's cap.
 */
export const LIBRARY_REST_PAGE = 500

const libraryPages: PagedSpec<LibraryRecipe> = {
	ref: api.recipes.cards,
	args: (cursor) => ({
		includeDeleted: true,
		...(cursor ? { limit: LIBRARY_REST_PAGE, cursor } : { limit: LIBRARY_PAGE }),
	}),
	page: readRecipePage,
	id: (recipe) => recipe.id,
	remember: true,
}

export type LibraryPages = Paged<LibraryRecipe> & { loadMore(): void }

/** The whole Library, newest first, loading later pages on its own until it has them all. */
export function useLibrary(): LibraryPages {
	const pages = usePaginatedBackendQuery(libraryPages, "library")
	const next = pages.status === "ready" && pages.hasMore && !pages.loadingMore && !pages.moreError
	const { loadMore } = pages
	useEffect(() => {
		if (next) loadMore()
	}, [next, loadMore])
	const items = pages.status === "ready" ? pages.items : null
	const owner = useOwner()
	useEffect(() => {
		if (items) lastSeen = { owner, items }
	}, [owner, items])
	return pages
}

function useOwner() {
	const session = useSession()
	return session.status === "signedIn" ? session.user.id : undefined
}

let lastSeen: { owner?: string; items: LibraryRecipe[] } = { items: [] }

/** What the Library showed this account of a recipe (by id or slug), so its page opens on that title
 *  and photo while the rest loads. Undefined for a recipe it never showed. */
export function useRecipeSeed(recipe: string) {
	const owner = useOwner()
	if (!owner || lastSeen.owner !== owner) return undefined
	const found = lastSeen.items.find((row) => row.id === recipe || row.slug === recipe)
	return found && { title: found.title, imageUrl: found.imageUrl, recipeId: found.id }
}

export const collectionsSpec = remembered(querySpec(api.collections.list, {}, readCollections))

/** The household's live collections, Want to Try first, then by name. */
export function useCollections(): Loadable<Collection[]> {
	return useBackendQuery(collectionsSpec)
}

/** A collection's members as the backend pages them (newest filed first). */
export function collectionPages(collectionId: string): PagedSpec<LibraryRecipe> {
	return {
		ref: api.collections.members,
		args: (cursor) => ({
			collectionId: collectionId as Id<"recipeCollections">,
			limit: LIBRARY_PAGE,
			...(cursor ? { cursor } : {}),
		}),
		page: readCollectionPage,
		id: (recipe) => recipe.id,
	}
}

/** Remembered: the Library's shelves wait for the imports, whose card stands among them. */
export const importsSpec = remembered(
	querySpec(api.importJobs.getVisibleJobs, {}, (raw) => latestImports(readImportJobs(raw))),
)

/** The household's visible import jobs (`importJobs:getVisibleJobs`), newest first, one per link
 *  (the latest attempt at it). */
export function useImports(): Loadable<ImportJob[]> {
	return useBackendQuery(importsSpec)
}

const jobSpec = <T>(jobId: string | null, parse: (raw: unknown) => T, householdId?: string) =>
	jobId
		? querySpec(
				api.importJobs.getJob,
				{ jobId: jobId as Id<"importJobs">, ...(householdId ? { householdId } : {}) },
				parse,
			)
		: "skip"

/** One job, live; null once it is gone. */
export function useImportJob(jobId: string): Loadable<ImportJob | null> {
	const job = useBackendQuery(jobSpec(jobId, readImportSummary))
	if (job.status === "error" && job.error.code === "not_found")
		return { status: "ready", data: null, reconnecting: false }
	return job
}

/** The job with its extraction, for the review editor; in the household it opened in, once known. */
export function useImportReview(
	jobId: string | null,
	householdId?: string,
): Loadable<ImportReview> {
	return useBackendQuery(jobSpec(jobId, readImportReview, householdId))
}
