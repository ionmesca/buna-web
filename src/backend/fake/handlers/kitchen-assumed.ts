// What an agent only assumed somebody can't eat. It is never written into the notes: it waits here until
// a person answers, the dishes leave the food out meanwhile, and the kitchen isn't ready before.
import { asLine } from "../../../lib/food-lines"
import type { FakeContext } from "../live-queries"
import { recordChange } from "./change-log"

export interface Assumed {
	/** A name, or "Household". */
	who: string
	/** As a line in the safety notes would say it: "no shellfish". */
	what: string
}

const setup = (ctx: FakeContext) => ctx.db.all("kitchenSetups")[0]

export const assumedIn = (ctx: FakeContext) => (setup(ctx)?.assumed ?? []) as Assumed[]

function write(ctx: FakeContext, runId: string, assumed: Assumed[]) {
	const row = setup(ctx)
	if (!row || (assumed.length === 0 && assumedIn(ctx).length === 0)) return
	recordChange(ctx, runId, row._id, { assumed: assumedIn(ctx) })
	ctx.db.patch(row._id, { assumed })
}

/** Somebody answered these, whatever they said. */
export const settle = (ctx: FakeContext, runId: string, answered: (one: Assumed) => boolean) =>
	write(
		ctx,
		runId,
		assumedIn(ctx).filter((one) => !answered(one)),
	)

export const assume = (
	ctx: FakeContext,
	runId: string,
	more: ReadonlyArray<{ who: string; food: string }>,
) =>
	write(ctx, runId, [
		...assumedIn(ctx),
		...more.map(({ who, food }) => ({ who, what: asLine(food.trim()) })),
	])

export const renameAssumed = (
	ctx: FakeContext,
	runId: string,
	is: (name: string) => boolean,
	name: string,
) =>
	write(
		ctx,
		runId,
		assumedIn(ctx).map((one) => (is(one.who) ? { ...one, who: name } : one)),
	)
