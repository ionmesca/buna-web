import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type OptimisticUpdate } from "@/backend"
import { householdSummariesSchema } from "@/backend/schemas/household"
import type { householdInput } from "../actions/inputs"

type Input = z.output<typeof householdInput>

/** The Default label moves at once; a refused switch puts it back. */
const moveDefault: OptimisticUpdate<{ householdId: string }> = (store, args) => {
	const ref = api.householdMembers.listHouseholdsForUser
	for (const { args: queryArgs, value } of store.getAllQueries(ref)) {
		if (!Array.isArray(value)) continue
		store.setQuery(
			ref,
			queryArgs,
			value.map((row) => ({
				...(row as object),
				isDefault: (row as { householdId?: unknown }).householdId === args.householdId,
			})),
		)
	}
}

/** Every screen follows the default household, so Plan, Shopping and Library switch with it. */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const households = householdSummariesSchema.safeParse(
			await ctx.backend.query(api.householdMembers.listHouseholdsForUser, {}),
		)
		const name = households.success
			? households.data.find((row) => row.householdId === input.householdId)?.name
			: undefined
		const raw = await ctx.backend.mutation(
			api.householdMembers.setDefaultHousehold,
			{ householdId: input.householdId },
			{ optimisticUpdate: moveDefault },
		)
		return fromWrite(raw, name ? `Now showing ${name}` : "Default household changed")
	},
}

export default handler
