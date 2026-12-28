import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id, type OptimisticUpdate } from "@/backend"
import type { revokeTokenInput } from "../actions/inputs"

type Input = z.output<typeof revokeTokenInput>

const hideToken: OptimisticUpdate<{ tokenId: string }> = (store, args) => {
	const ref = api.bearerAuth.listMyConnectionTokens
	for (const { args: queryArgs, value } of store.getAllQueries(ref)) {
		if (!value) continue
		store.setQuery(
			ref,
			queryArgs,
			value.filter((row) => row._id !== args.tokenId),
		)
	}
}

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.bearerAuth.revokeBearerToken,
			{ tokenId: input.tokenId as Id<"bearerTokens"> },
			{ optimisticUpdate: hideToken },
		)
		return fromWrite(raw, "Disconnected")
	},
}

export default handler
