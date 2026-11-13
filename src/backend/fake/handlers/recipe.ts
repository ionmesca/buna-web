// Fake Read-page functions S6 owns (docs/owners.md): a recipe by id or slug, archived ones only when
// asked, and closing an import's note. The cook logs, pantry and list writes Read also calls belong
// to S7 and S4; Read's tests stand them in through ./recipe-neighbours.ts, never through the registry.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"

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
}
