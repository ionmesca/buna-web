// Fake Read-page functions S6 owns (docs/owners.md): a recipe by id or slug, archived ones only when
// asked. The cook logs, pantry and list writes Read also calls belong to S7 and S4; Read's tests
// stand them in through ./recipe-neighbours.ts, never through the registry.
import type { FakeDoc } from "../db"
import type { FakeContext, FakeHandlers } from "../live-queries"

const live = (doc: FakeDoc | null) => (doc && doc.deletedAt === undefined ? doc : null)

function getById(ctx: FakeContext, args: { id: string; includeDeleted?: boolean }) {
	const doc = ctx.db.get(args.id)
	if (!doc || !doc._id.startsWith("recipes_")) return null
	return args.includeDeleted ? doc : live(doc)
}

export const recipeHandlers: FakeHandlers = {
	"recipes:getById": getById,
	"recipes:getBySlug": (ctx: FakeContext, args: { slug: string }) =>
		ctx.db.all("recipes").find((row) => row.slug === args.slug && row.deletedAt === undefined) ??
		null,
}
