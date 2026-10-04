import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import { currentHouseholdId, NO_HOUSEHOLD } from "./household-id"

const EXPORT_FAILED = "Couldn't prepare your export. Please try again."

/** Asks the backend for the household's export; the screen downloads the returned file link. */
const handler: ActionHandler<Record<string, never>> = {
	async run(ctx) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const exported = await ctx.backend.action(api.dataExport.exportHouseholdData, { householdId })
		if (!exported.url) return { ok: false, code: "export_unavailable", message: EXPORT_FAILED }
		return {
			ok: true,
			summary: "Export ready",
			data: { url: exported.url, generatedAt: exported.generatedAt },
		}
	},
}

export default handler
