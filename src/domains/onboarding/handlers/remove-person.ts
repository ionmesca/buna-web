// remove_person: somebody doesn't eat here any more. They leave with all that is known about them, and
// everybody else stays, also whoever an agent is adding at the same moment. One Undo brings them back.
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import { kitchenSchema } from "@/backend/schemas/kitchen"
import type { removePersonInput } from "../actions/inputs"

const handler: ActionHandler<z.output<typeof removePersonInput>> = {
	async run(ctx, { key }) {
		const { people } = kitchenSchema.parse(await ctx.backend.query(api.kitchen.get, {}))
		const gone = people.find((person) => person.key === key)
		if (gone?.you)
			return { ok: false, code: "invalid_request", message: "You can't remove yourself." }
		const you = people.filter((person) => person.you).map(({ key, name }) => ({ key, name }))
		const raw = await ctx.backend.mutation(api.kitchen.setUp, {
			people: you,
			gone: [key],
			seen: [],
			requestId: ctx.operationId,
		})
		return fromWrite(raw, gone ? `${gone.name} removed` : "Removed")
	},
}

export default handler
