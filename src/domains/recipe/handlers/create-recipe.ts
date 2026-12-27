// A new recipe from the editor: `recipes:create` with what was written, under this run's id so Undo
// takes it away again. Answers the recipe's id, for the page to open.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { createRecipeInput } from "../inputs"

type Input = z.output<typeof createRecipeInput>
type CreateArgs = (typeof api.recipes.create)["_args"]

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		// The rows are the editor's (draft.ts), as `recipes:update` takes them.
		const args = { ...input, origin: "user_authored", changeRunId: ctx.operationId }
		const raw = await ctx.backend.mutation(api.recipes.create, args as unknown as CreateArgs)
		const done = fromWrite(raw, "Recipe saved")
		return done.ok ? { ...done, data: { recipeId: String((raw as { id?: unknown }).id) } } : done
	},
}

export default handler
