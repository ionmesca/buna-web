// The editor's Save (native RecipeEditModel.save): `recipes:update` with the partial patch the
// draft built, under this run's id so Undo puts the recipe back as it was. Not optimistic: the
// backend links renamed ingredients and works out measures, and the live Read page shows its answer.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api, type Id } from "@/backend"
import type { updateRecipeInput } from "../inputs"

type Input = z.output<typeof updateRecipeInput>
type UpdateArgs = (typeof api.recipes.update)["_args"]

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const { id, ...fields } = input
		// The rows carry the stored fields the backend takes, including `section`, `optional` and
		// `amountRange`, which the committed function spec (an October snapshot) predates; the next
		// `inputs:refresh` brings them into the generated type.
		const args = { ...fields, id: id as Id<"recipes">, changeRunId: ctx.operationId } as UpdateArgs
		const raw = await ctx.backend.mutation(api.recipes.update, args)
		return fromWrite(raw, "Recipe saved")
	},
}

export default handler
