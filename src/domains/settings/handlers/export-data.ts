import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import { currentHouseholdId, NO_HOUSEHOLD } from "./household-id"

const EXPORT_FAILED = "Couldn't prepare your export. Please try again."

/** Saves the export file the backend prepared (a short-lived link) in this browser. */
function download(url: string) {
	const link = document.createElement("a")
	link.href = url
	link.download = "buna-export.json"
	link.rel = "noopener"
	document.body.append(link)
	link.click()
	link.remove()
}

/**
 * Asks the backend for the household's export and downloads it here, whoever ran it (the Account
 * button or the palette), so no caller has to finish the job.
 */
const handler: ActionHandler<Record<string, never>> = {
	async run(ctx) {
		const householdId = await currentHouseholdId(ctx)
		if (!householdId) return NO_HOUSEHOLD
		const exported = await ctx.backend.action(api.dataExport.exportHouseholdData, { householdId })
		if (!exported.url) return { ok: false, code: "export_unavailable", message: EXPORT_FAILED }
		if (typeof document !== "undefined") download(exported.url)
		return {
			ok: true,
			summary: "Export downloaded",
			data: { url: exported.url, generatedAt: exported.generatedAt },
		}
	},
}

export default handler
