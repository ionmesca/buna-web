import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import type { householdInput } from "../actions/inputs"

type Input = z.output<typeof householdInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		await ctx.backend.mutation(api.sharedShoppingList.resetLink, input)
		return { ok: true, summary: "The old link no longer works" }
	},
}

export default handler
