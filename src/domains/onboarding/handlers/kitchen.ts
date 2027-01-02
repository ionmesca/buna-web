// What the kitchen's questions write, in one file: a page asks most of them, and each is a few lines. The backend
// keeps the answers where every agent reads them (the people and the safety notes).
import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import { kitchenSchema } from "@/backend/schemas/kitchen"
import type * as input from "../actions/inputs"

/** Who eats here and what they can't eat, as one write. It sets the default servings to the headcount. */
export const setUpKitchen: ActionHandler<z.output<typeof input.setUpKitchenInput>> = {
	async run(ctx, { people, gone, seen }) {
		const raw = await ctx.backend.mutation(api.kitchen.setUp, {
			people,
			...(gone ? { gone } : {}),
			...(seen ? { seen } : {}),
			requestId: ctx.operationId,
		})
		return fromWrite(raw, "Saved")
	},
}

/** A name, a picture, the foods somebody can't eat, or a rule that no longer holds. */
export const changePerson: ActionHandler<z.output<typeof input.changePersonInput>> = {
	async run(ctx, said) {
		const raw = await ctx.backend.mutation(api.kitchen.updatePerson, {
			...said,
			requestId: ctx.operationId,
		})
		return fromWrite(raw, "Saved")
	},
}

/**
 * Somebody doesn't eat here any more. They leave with all that is known about them, and everybody else stays, also
 * whoever an agent is adding at the same moment. One Undo brings them back.
 */
export const removePerson: ActionHandler<z.output<typeof input.removePersonInput>> = {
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

/** A like or a guess is dropped, or brought back. */
export const keepHabit: ActionHandler<z.output<typeof input.keepHabitInput>> = {
	async run(ctx, { key, keep }) {
		const write = keep ? api.kitchen.restore : api.kitchen.drop
		const raw = await ctx.backend.mutation(write, { key, requestId: ctx.operationId })
		return fromWrite(raw, keep ? "Kept" : "Dropped")
	},
}

/** What this household likes or doesn't, in their own words. */
export const addTastes: ActionHandler<z.output<typeof input.addTastesInput>> = {
	async run(ctx, said) {
		const raw = await ctx.backend.mutation(api.kitchen.addTastes, {
			...said,
			requestId: ctx.operationId,
		})
		return fromWrite(raw, "Saved")
	},
}
