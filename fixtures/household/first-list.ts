// The demo's first kitchen has a list that follows its dinners, as both real backends keep it: the self-hosted
// one's own rule runs after whatever changed the plan. The other scenes have a list of their own.
import { syncMealGroceries } from "../../self-host/convex/lib/mealGroceries"
import type { FakeContext, FakeHandler, FakeHandlers } from "../../src/backend/fake/live-queries"
import { capital } from "../../src/lib/food-lines"
import { larder, larderPicture } from "./demo/larder"
import { SHARE_TOKEN } from "./shopping"

const LINE = /^(\d+) (?:(g|ml|tins?|bunch) )?(.+)$/

/** "400 ml coconut milk", with its picture and aisle where the demo's larder has it. */
export function ingredient(raw: string) {
	const [, amount, unit, food = raw] = LINE.exec(raw) ?? []
	const name = capital(food)
	const known = [name, name.replace(/e?s$/, ""), `${name}s`, name.split(" ")[0] ?? ""].find(
		larderPicture,
	)
	const { aisle, imageUrl } = known ? larder(known) : {}
	return {
		raw,
		name,
		amount: amount ? Number(amount) : undefined,
		unit,
		category: aisle,
		imageUrl,
	}
}

/** Every list the hosted backend begins has its link to share. */
function link(ctx: FakeContext) {
	for (const list of ctx.db.all("shoppingLists"))
		if (!list.shareToken) ctx.db.patch(list._id, { shareToken: SHARE_TOKEN })
}

export function withListOfDinners(handlers: FakeHandlers): FakeHandlers {
	const follows =
		(handler: FakeHandler): FakeHandler =>
		(ctx, args) => {
			const before = ctx.db.all("mealSlots")
			const result = handler(ctx, args)
			if (JSON.stringify(before) !== JSON.stringify(ctx.db.all("mealSlots"))) {
				syncMealGroceries(ctx, before)
				link(ctx)
			}
			return result
		}
	return Object.fromEntries(Object.entries(handlers).map(([name, one]) => [name, follows(one)]))
}
