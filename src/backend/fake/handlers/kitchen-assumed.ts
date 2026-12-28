// What an agent only assumed somebody can't eat. It is never written into the notes: it waits here until
// a person answers, the dishes leave the food out meanwhile, and the kitchen isn't ready before.
import type { FakeContext } from "../live-queries"

export interface Assumed {
	/** A name, or "Household". */
	who: string
	/** As a line in the safety notes would say it: "no shellfish". */
	what: string
}

const setup = (ctx: FakeContext) => ctx.db.all("kitchenSetups")[0]

export const assumedIn = (ctx: FakeContext) => (setup(ctx)?.assumed ?? []) as Assumed[]

function write(ctx: FakeContext, assumed: Assumed[]) {
	const row = setup(ctx)
	if (row) ctx.db.patch(row._id, { assumed })
}

/** Somebody answered these, whatever they said. */
export const settle = (ctx: FakeContext, answered: (one: Assumed) => boolean) =>
	write(
		ctx,
		assumedIn(ctx).filter((one) => !answered(one)),
	)

export const assume = (ctx: FakeContext, more: ReadonlyArray<{ who: string; food: string }>) =>
	write(ctx, [
		...assumedIn(ctx),
		...more.map(({ who, food }) => ({ who, what: `no ${food.trim().toLowerCase()}` })),
	])

export const renameAssumed = (ctx: FakeContext, is: (name: string) => boolean, name: string) =>
	write(
		ctx,
		assumedIn(ctx).map((one) => (is(one.who) ? { ...one, who: name } : one)),
	)
