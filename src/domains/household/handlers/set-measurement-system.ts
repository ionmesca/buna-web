import type { z } from "zod"
import { type ActionHandler, fromWrite } from "@/actions"
import { api } from "@/backend"
import type { setMeasurementSystemInput } from "../inputs"
import { showHouseholdPatch } from "./optimistic"

type Input = z.output<typeof setMeasurementSystemInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const raw = await ctx.backend.mutation(
			api.households.setMeasurementSystem,
			{
				measurementSystem: input.measurementSystem,
				actor: "settings-ui",
				requestId: ctx.operationId,
			},
			{ optimisticUpdate: (store) => showHouseholdPatch(store, input) },
		)
		return fromWrite(raw, input.measurementSystem === "us" ? "Units: US" : "Units: Metric")
	},
}

export default handler
