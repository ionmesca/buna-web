import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import type { haveShoppingItemInput } from "../inputs"
import keep from "./add-pantry-items"
import toggle from "./toggle-shopping-item"

type Input = z.output<typeof haveShoppingItemInput>

// The line is checked off (at once, as a tick is) and the thing goes into the pantry. Both writes carry the
// one run id, so Undo takes both back. A pantry that says no puts the line back on the list: a thing that is
// checked off and not at home is a thing nobody buys.
const handler: ActionHandler<Input> = {
	async run(ctx, { itemId, name }) {
		const tick = (checked: boolean) => toggle.run(ctx, { itemId, checked })
		const ticked = await tick(true)
		if (!ticked.ok) return ticked
		try {
			const kept = await keep.run(ctx, { items: [{ name }] })
			if (!kept.ok) await tick(false)
			return kept
		} catch (error) {
			await tick(false).catch(() => undefined)
			throw error
		}
	},
}

export default handler
