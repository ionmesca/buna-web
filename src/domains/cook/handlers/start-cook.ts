import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { startCookInput } from "../inputs"
import { cookPath } from "../rules"

type Input = z.output<typeof startCookInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		if (input.dishId && !input.slotId)
			return { ok: false, code: "invalid_input", message: "A dish needs its meal." }
		const meal = input.slotId ? { slotId: input.slotId, dishId: input.dishId } : undefined
		ctx.navigate(cookPath(input.recipeId, { meal }))
		return { ok: true, summary: "Cooking" }
	},
}

export default handler
