// start_cook: opens Cook for the recipe named, or the one open on the Read page with the meal it
// was opened from (the C key runs with no input). Navigation only; nothing is written.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { recipeOnRead } from "../actions/on-read"
import type { startCookInput } from "../inputs"
import { cookPath } from "../rules"

type Input = z.output<typeof startCookInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const onRead = input.recipeId ? undefined : recipeOnRead(ctx.screen)
		const recipeId = input.recipeId ?? onRead?.recipeId
		if (!recipeId) return { ok: false, code: "no_recipe", message: "Open a recipe first." }
		const slotId = input.recipeId ? input.slotId : onRead?.slotId
		const dishId = input.recipeId ? input.dishId : onRead?.dishId
		if (dishId && !slotId)
			return { ok: false, code: "invalid_input", message: "A dish needs its meal." }
		ctx.navigate(cookPath(recipeId, { meal: slotId ? { slotId, dishId } : undefined }))
		return { ok: true, summary: "Cooking" }
	},
}

export default handler
