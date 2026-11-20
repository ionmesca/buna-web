// Fake Read-page functions S6 owns (docs/owners.md): a recipe by id or slug, archived ones only when
// asked, closing an import's note, and the editor's update (fields replaced as sent, undoable). The cook logs, pantry and list writes Read also calls belong
// to S7 and S4; Read's tests stand them in through ./recipe-neighbours.ts, never through the registry.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { recordChange } from "./change-log"

const live = (doc: FakeDoc | null) => (doc && doc.deletedAt === undefined ? doc : null)

function getById(ctx: FakeContext, args: { id: string; includeDeleted?: boolean }) {
	const doc = ctx.db.get(args.id)
	if (!doc?._id.startsWith("recipes_")) return null
	return args.includeDeleted ? doc : live(doc)
}

export const recipeHandlers: FakeHandlers = {
	"recipes:getById": getById,
	"recipes:getBySlug": (ctx: FakeContext, args: { slug: string }) =>
		ctx.db.all("recipes").find((row) => row.slug === args.slug && row.deletedAt === undefined) ??
		null,
	/** Closes an import's note for good; closing it twice keeps the first close. */
	"recipes:dismissImportNotice": (ctx: FakeContext, args: { id: string }) => {
		const doc = ctx.db.get(args.id)
		if (!doc?._id.startsWith("recipes_")) throw fakeDomainError("not_found", "Recipe not found.")
		const notice = doc.importNotice as Record<string, unknown> | undefined
		if (notice && notice.dismissedAt === undefined)
			ctx.db.patch(doc._id, { importNotice: { ...notice, dismissedAt: ctx.now() } })
		return { success: true, id: doc._id }
	},
	/** The editor's fields, replaced as sent (an array whole), under the run's id for Undo. */
	"recipes:update": (ctx: FakeContext, args: Record<string, unknown> & { id: string }) => {
		const doc = ctx.db.get(args.id)
		if (!doc?._id.startsWith("recipes_")) throw fakeDomainError("not_found", "Recipe not found.")
		const { id: _id, changeRunId, ...fields } = args
		const runId =
			typeof changeRunId === "string" && changeRunId ? changeRunId : `change_${ctx.now()}`
		const changed = Object.keys(fields).filter((key) => EDITABLE.has(key))
		recordChange(ctx, runId, doc._id, Object.fromEntries(changed.map((key) => [key, doc[key]])))
		ctx.db.patch(doc._id, {
			...Object.fromEntries(changed.map((key) => [key, fields[key]])),
			updatedAt: ctx.now(),
		})
		return {
			success: true,
			changeRunId: runId,
			id: doc._id,
			slug: doc.slug ?? doc._id,
			receipt: {
				outcome: "applied",
				affected: [doc.slug ?? doc._id],
				operationId: runId,
				recovery: { class: "reversible", undoHandle: runId },
			},
		}
	},
}

const EDITABLE = new Set(["title", "servings", "ingredients", "steps", "tips"])
