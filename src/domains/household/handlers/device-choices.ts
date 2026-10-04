import type { ActionHandler } from "@/actions"
import { setupDevice } from "../device"

export const skipEmail: ActionHandler<{ skipped: boolean }> = {
	async run(_ctx, input) {
		setupDevice.set({ emailSkipped: input.skipped })
		return { ok: true, summary: input.skipped ? "Skipped email" : "Email is back on the list" }
	},
}

export const hideCard: ActionHandler<{ hidden: boolean }> = {
	async run(_ctx, input) {
		setupDevice.set({ planCardHidden: input.hidden })
		return { ok: true, summary: input.hidden ? "Setup card hidden" : "Setup card shown" }
	},
}
