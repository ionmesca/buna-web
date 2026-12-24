// Fake Library functions: recipe pages (newest first, keyed cursors so a removed row never shifts a
// later page), archive / restore / delete forever, and collections with membership, the Want to
// Try pointer and change rows so Undo reverses a run. Same envelopes as the backend
// (recipes.ts, collections.ts, collections/core.ts). Imports live in library-imports.ts.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { sequenced } from "../sequence"
import { recordChange } from "./change-log"
import { logCollectionEvent } from "./library-activity"

const failure = (code: string, message: string) => ({ ok: false, error: { code, message } })
const applied = (runId: string, affected: string[]) => ({
	outcome: "applied",
	affected,
	operationId: runId,
	recovery: { class: "reversible", undoHandle: runId },
})

let runCounter = 0
const runOf = (given: unknown, prefix: string) => {
	runCounter += 1
	return typeof given === "string" && given.trim() ? given : `${prefix}_${sequenced(runCounter)}`
}

/** Newest first, then a page after the cursor (the last row's creation time on the page before). */
function page(rows: FakeDoc[], cursor: unknown, limit: unknown) {
	const size = Math.max(1, Math.min(typeof limit === "number" ? limit : 20, 500))
	const sorted = [...rows].sort((a, b) => b._creationTime - a._creationTime)
	const after = typeof cursor === "string" ? Number(cursor) : Number.POSITIVE_INFINITY
	const rest = sorted.filter((row) => row._creationTime < after)
	const items = rest.slice(0, size)
	const hasMore = rest.length > size
	const last = items.at(-1)
	return { items, hasMore, cursor: hasMore && last ? String(last._creationTime) : null }
}

const LEAN = [
	"_id",
	"_creationTime",
	"slug",
	"title",
	"imageUrl",
	"thumbUrl",
	"cuisine",
	"times",
	"skillLevel",
	"tags",
	"timesMade",
	"lastMadeAt",
	"deletedAt",
] as const

function listRecipes(ctx: FakeContext, args: Record<string, unknown>) {
	const rows = ctx.db
		.all("recipes")
		.filter((row) => args.includeDeleted === true || row.deletedAt === undefined)
	const { items, hasMore, cursor } = page(rows, args.cursor, args.limit)
	const recipes = args.lean
		? items.map((row) => Object.fromEntries(LEAN.filter((k) => k in row).map((k) => [k, row[k]])))
		: items
	return { recipes, hasMore, cursor }
}

function recipeWrite(
	ctx: FakeContext,
	args: { id: string; changeRunId?: string },
	archive: boolean,
) {
	const recipe = ctx.db.get(args.id)
	if (!recipe || (!archive && recipe.deletedAt === undefined))
		return failure("not_found", "Recipe not accessible.")
	const runId = runOf(args.changeRunId, "change")
	recordChange(ctx, runId, recipe._id, { deletedAt: recipe.deletedAt })
	ctx.db.patch(recipe._id, { deletedAt: archive ? ctx.now() : undefined, updatedAt: ctx.now() })
	return { id: recipe._id, receipt: applied(runId, [recipe._id]) }
}

const household = (ctx: FakeContext) => ctx.db.all("households")[0]
const liveCollections = (ctx: FakeContext) =>
	ctx.db.all("recipeCollections").filter((row) => row.deletedAt === undefined)

function nameProblem(ctx: FakeContext, raw: unknown, excludingId?: string) {
	const name = typeof raw === "string" ? raw.trim() : ""
	if (!name) return { problem: failure("invalid_name", "Collection name cannot be empty.") }
	if (name.length > 60)
		return {
			problem: failure("invalid_name", "Collection name must be 60 characters or fewer."),
		}
	const taken = liveCollections(ctx).find(
		(row) => row._id !== excludingId && String(row.name).toLowerCase() === name.toLowerCase(),
	)
	if (taken)
		return {
			problem: failure("name_conflict", `A collection named “${taken.name}” already exists.`),
		}
	return { name }
}

function members(ctx: FakeContext, collectionId: string) {
	return ctx.db
		.all("collectionMembers")
		.filter((row) => row.collectionId === collectionId && row.removedAt === undefined)
		.sort((a, b) => Number(b.addedAt) - Number(a.addedAt))
}

function listCollections(ctx: FakeContext, args: { includeDeleted?: boolean }) {
	const trialId = household(ctx)?.trialCollectionId
	const recipes = new Map(ctx.db.all("recipes").map((row) => [row._id, row]))
	const collections = ctx.db
		.all("recipeCollections")
		.filter((row) => args.includeDeleted || row.deletedAt === undefined)
		.map((row) => {
			const active = members(ctx, row._id)
				.map((member) => recipes.get(String(member.recipeId)))
				.filter((recipe): recipe is FakeDoc => recipe !== undefined && !recipe.deletedAt)
			return {
				id: row._id,
				name: row.name,
				isTrial: trialId === row._id,
				count: active.length,
				memberRecipeIds: active.map((recipe) => recipe._id),
				sampleTitles: active.slice(0, 3).map((recipe) => recipe.title),
				coverUrls: active
					.map((recipe) => recipe.imageUrl)
					.filter((url): url is string => typeof url === "string")
					.slice(0, 4),
				deletedAt: row.deletedAt,
			}
		})
	return { ok: true, collections }
}

function collectionMembersPage(ctx: FakeContext, args: Record<string, unknown>) {
	const collection = ctx.db.get(String(args.collectionId))
	if (!collection || collection.deletedAt !== undefined)
		return failure("not_found", "Collection not accessible.")
	const rows = members(ctx, collection._id).map((row) => ({
		...row,
		_creationTime: Number(row.addedAt),
	}))
	const { items, hasMore, cursor } = page(rows, args.cursor, args.limit ?? 50)
	return {
		ok: true,
		members: items.flatMap((member) => {
			const recipe = ctx.db.get(String(member.recipeId))
			if (!recipe || recipe.deletedAt) return []
			return [
				{ ...member, recipe: { id: recipe._id, title: recipe.title, imageUrl: recipe.imageUrl } },
			]
		}),
		cursor,
		hasMore,
	}
}

function insertCollection(ctx: FakeContext, runId: string, name: string) {
	const id = ctx.db.insert("recipeCollections", { name, createdAt: ctx.now() })
	// Undo of a create soft-deletes it.
	recordChange(ctx, runId, id, { deletedAt: ctx.now() })
	return id
}

function createCollection(ctx: FakeContext, args: { name: string; runId?: string }) {
	const checked = nameProblem(ctx, args.name)
	if (!checked.name) return checked.problem
	const runId = runOf(args.runId, "collection_create")
	const id = insertCollection(ctx, runId, checked.name)
	const made = ctx.db.get(id)
	if (made) logCollectionEvent(ctx, { action: "create", collection: made, runId, at: ctx.now() })
	return { ok: true, id, runId, receipt: applied(runId, [id]) }
}

function renameCollection(ctx: FakeContext, args: Record<string, string>) {
	const collection = ctx.db.get(String(args.collectionId))
	if (!collection || collection.deletedAt !== undefined)
		return failure("not_found", "Collection not accessible.")
	const checked = nameProblem(ctx, args.name, collection._id)
	if (!checked.name) return checked.problem
	const runId = runOf(args.runId, "collection_rename")
	if (checked.name === collection.name)
		return { ok: true, id: collection._id, runId, unchanged: true }
	recordChange(ctx, runId, collection._id, { name: collection.name })
	ctx.db.patch(collection._id, { name: checked.name })
	return { ok: true, id: collection._id, runId, receipt: applied(runId, [collection._id]) }
}

function removeCollection(ctx: FakeContext, args: Record<string, string>) {
	const collection = ctx.db.get(String(args.collectionId))
	if (!collection || collection.deletedAt !== undefined)
		return failure("not_found", "Collection not accessible.")
	const runId = runOf(args.runId, "collection_delete")
	recordChange(ctx, runId, collection._id, { deletedAt: undefined })
	const at = ctx.now()
	ctx.db.patch(collection._id, { deletedAt: at })
	logCollectionEvent(ctx, { action: "delete", collection, runId, at })
	const home = household(ctx)
	let replacementId: string | undefined
	if (home && home.trialCollectionId === collection._id) {
		replacementId = insertCollection(ctx, runId, "Want to Try")
		recordChange(ctx, runId, home._id, { trialCollectionId: collection._id })
		ctx.db.patch(home._id, { trialCollectionId: replacementId })
	}
	return {
		ok: true,
		id: collection._id,
		replacementId,
		runId,
		receipt: applied(runId, [collection._id]),
	}
}

function restoreCollection(ctx: FakeContext, args: Record<string, string>) {
	const collection = ctx.db.get(String(args.collectionId))
	if (!collection || collection.deletedAt === undefined)
		return failure("not_found", "Deleted collection not accessible.")
	const runId = runOf(args.runId, "collection_restore")
	recordChange(ctx, runId, collection._id, { deletedAt: collection.deletedAt })
	ctx.db.patch(collection._id, { deletedAt: undefined })
	return { ok: true, id: collection._id, runId, receipt: applied(runId, [collection._id]) }
}

function membership(mode: "file" | "unfile") {
	return (
		ctx: FakeContext,
		args: { collectionId: string; recipeIds: string[]; runId?: string },
	) => {
		const collection = ctx.db.get(args.collectionId)
		if (!collection || collection.deletedAt !== undefined)
			return failure("not_found", "Collection not accessible.")
		for (const id of args.recipeIds)
			if (!ctx.db.get(id)) return failure("not_found", "Recipe not accessible.")
		const runId = runOf(args.runId, `collection_${mode}`)
		const rows = ctx.db.all("collectionMembers").filter((r) => r.collectionId === collection._id)
		let changed = 0
		for (const recipeId of args.recipeIds) {
			const row = rows.find((r) => r.recipeId === recipeId)
			const inside = row !== undefined && row.removedAt === undefined
			if ((mode === "file") === inside) continue
			changed += 1
			if (mode === "unfile" && row) {
				recordChange(ctx, runId, row._id, { removedAt: undefined })
				ctx.db.patch(row._id, { removedAt: ctx.now() })
			} else if (row) {
				recordChange(ctx, runId, row._id, { removedAt: row.removedAt, addedAt: row.addedAt })
				ctx.db.patch(row._id, { removedAt: undefined, addedAt: ctx.now() + changed })
			} else {
				const id = ctx.db.insert("collectionMembers", {
					collectionId: collection._id,
					recipeId,
					addedAt: ctx.now() + changed,
				})
				recordChange(ctx, runId, id, { removedAt: ctx.now() })
			}
		}
		const unchanged = args.recipeIds.length - changed
		return { ok: true, runId, changed, unchanged, receipt: applied(runId, []) }
	}
}

function ensureTrial(ctx: FakeContext) {
	const home = household(ctx)
	if (!home) throw fakeDomainError("not_found", "Household not found.")
	const current = home.trialCollectionId ? ctx.db.get(String(home.trialCollectionId)) : null
	if (current && current.deletedAt === undefined)
		return { ok: true, id: current._id, created: false }
	const runId = runOf(undefined, "trial_ensure")
	const id = insertCollection(ctx, runId, "Want to Try")
	ctx.db.patch(home._id, { trialCollectionId: id })
	return { ok: true, id, runId, created: true }
}

export const libraryHandlers: FakeHandlers = {
	"recipes:list": listRecipes,
	/** The household's recipes not archived (recipes.ts count); onboarding's first plan reads it. */
	"recipes:count": (ctx: FakeContext) =>
		ctx.db.all("recipes").filter((row) => row.deletedAt === undefined).length,
	"recipes:remove": (ctx: FakeContext, args: { id: string; changeRunId?: string }) =>
		recipeWrite(ctx, args, true),
	"recipes:restore": (ctx: FakeContext, args: { id: string; changeRunId?: string }) =>
		recipeWrite(ctx, args, false),
	"recipes:destroy": (ctx: FakeContext, args: { id: string }) => {
		const recipe = ctx.db.get(args.id)
		if (!recipe) return failure("not_found", "Recipe not accessible.")
		if (recipe.deletedAt === undefined)
			return failure("not_archived", "Only archived recipes can be permanently deleted.")
		ctx.db.delete(recipe._id)
		return recipe._id
	},
	"collections:list": listCollections,
	"collections:members": collectionMembersPage,
	"collections:create": createCollection,
	"collections:rename": renameCollection,
	"collections:remove": removeCollection,
	"collections:restore": restoreCollection,
	"collections:file": membership("file"),
	"collections:unfile": membership("unfile"),
	"collections:ensureTrialCollection": ensureTrial,
}
