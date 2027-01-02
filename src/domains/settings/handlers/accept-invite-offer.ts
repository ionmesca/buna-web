import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type OptimisticUpdate } from "@/backend"
import { inviteOffersSchema } from "@/backend/schemas/household-people"
import type { inviteTokenInput } from "../actions/inputs"

type Input = z.output<typeof inviteTokenInput>

/** The offer leaves "Waiting for you" at once; a refused join puts that row back. */
const hideOffer: OptimisticUpdate<{ token: string }> = (store, args) => {
	const ref = api.householdInvites.listMyInviteOffers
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
		const offers = inviteOffersSchema.safeParse(
			await ctx.backend.query(api.householdInvites.listMyInviteOffers, {}),
		)
		const name = offers.success
			? offers.data.find((offer) => offer.token === input.token)?.householdName
			: undefined
		const raw = await ctx.backend.mutation(
			api.householdInvites.acceptInvite,
			{ token: input.token },
			{ optimisticUpdate: hideOffer },
		)
		return fromWrite(raw, name ? `You joined ${name}` : "You joined the household")
	},
}

export default handler
