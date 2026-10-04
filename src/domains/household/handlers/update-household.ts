import type { z } from "zod"
import { type ActionHandler, type Done, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { updateHouseholdInput } from "../inputs"
import { showHouseholdPatch } from "./optimistic"

type Input = z.output<typeof updateHouseholdInput>

/**
 * One door per field group, as native writes them: time limits through `households:patchSchedule`
 * (never `dinnerTime`), name and servings through `households:upsertHousehold`. The operation id is
 * the request id, so a retried run is the same request.
 */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		let done: Done = { ok: true, summary: "Saved" }
		const { weeknightMaxMinutes, weekendMaxMinutes } = input.schedule ?? {}
		if (weeknightMaxMinutes !== undefined || weekendMaxMinutes !== undefined) {
			const raw = await ctx.backend.mutation(
				api.households.patchSchedule,
				{
					weeknightMaxMinutes,
					weekendMaxMinutes,
					actor: "settings-ui",
					requestId: ctx.operationId,
				},
				{ optimisticUpdate: (store) => showHouseholdPatch(store, { schedule: input.schedule }) },
			)
			done = fromWrite(raw, "Saved")
			if (!done.ok) return done
		}
		if (input.name !== undefined || input.defaultServings !== undefined) {
			const patch = { name: input.name, defaultServings: input.defaultServings }
			const raw = await ctx.backend.mutation(
				api.households.upsertHousehold,
				{ ...patch, actor: "settings-ui", requestId: `${ctx.operationId}:household` },
				{ optimisticUpdate: (store) => showHouseholdPatch(store, patch) },
			)
			done = fromWrite(raw, "Saved")
		}
		return done
	},
}

export default handler
