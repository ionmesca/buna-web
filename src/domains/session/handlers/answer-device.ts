// approve_device and deny_device: the person's answer to a tool that shows a code in a terminal. The
// tool is waiting for it, and finishes there.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import type { approveDeviceInput, denyDeviceInput } from "../inputs"

export const approve: ActionHandler<z.output<typeof approveDeviceInput>> = {
	async run(ctx, input) {
		const { householdName } = await ctx.backend.mutation(api.deviceAuth.approveDevice, input)
		return { ok: true, summary: "Device approved", data: { householdName } }
	},
}

export const deny: ActionHandler<z.output<typeof denyDeviceInput>> = {
	async run(ctx, input) {
		await ctx.backend.mutation(api.deviceAuth.denyDevice, input)
		return { ok: true, summary: "Device denied" }
	},
}
