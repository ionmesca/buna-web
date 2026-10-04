import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type OptimisticUpdate } from "@/backend"
import type { inviteTokenInput } from "../actions/inputs"

type Input = z.output<typeof inviteTokenInput>

/** The row leaves every live invite list at once; a refusal puts it back. */
const hideInvite: OptimisticUpdate<{ token: string }> = (store, args) => {
	const ref = api.householdInvites.listHouseholdInvites
	for (const { args: queryArgs, value } of store.getAllQueries(ref)) {
		if (!Array.isArray(value)) continue
		store.setQuery(
			ref,
			queryArgs,
			value.filter((row) => (row as { token?: unknown }).token !== args.token),
		)
	}
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.householdInvites.revokeInvite,
			{ token: input.token },
			{ optimisticUpdate: hideInvite },
		)
		return fromWrite(raw, "Invite revoked")
	},
}

export default handler
