import type { z } from "zod"
import { type ActionHandler, type Done, fromWrite } from "@/actions"
import { api, toUserFacingError } from "@/backend"
import type { updateHouseholdInput } from "../inputs"
import { showHouseholdPatch } from "./optimistic"

type Input = z.output<typeof updateHouseholdInput>

/**
 * One door per field group, as native writes them: time limits through `households:patchSchedule`
 * (never `dinnerTime`), name and servings through `households:upsertHousehold`. The operation id is
 * the request id, so a retried run is the same request. The two writes are not one transaction: when
 * the second is refused after the first landed, the failure says the time limits were saved.
 */
const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		let done: Done = { ok: true, summary: "Saved" }
		const { weeknightMaxMinutes, weekendMaxMinutes } = input.schedule ?? {}
		const scheduled = weeknightMaxMinutes !== undefined || weekendMaxMinutes !== undefined
		if (scheduled) {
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
			let saved: Done
			try {
				const raw = await ctx.backend.mutation(
					api.households.upsertHousehold,
					{ ...patch, actor: "settings-ui", requestId: `${ctx.operationId}:household` },
					{ optimisticUpdate: (store) => showHouseholdPatch(store, patch) },
				)
				saved = fromWrite(raw, "Saved")
			} catch (error) {
				// A lost answer stays the runner's to call (unknown); a plain refusal is ours to word.
				const refused = scheduled ? toUserFacingError(error) : null
				if (refused?.outcome !== "rejected") throw error
				saved = { ok: false, code: refused.code, message: refused.message }
			}
			// The time limits already landed: say so, rather than report the whole change as refused.
			if (!saved.ok && scheduled)
				return { ...saved, message: `Time limits saved. The rest wasn't: ${saved.message}` }
			done = saved
		}
		return done
	},
}

export default handler
