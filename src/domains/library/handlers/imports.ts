// Import writes: start one (a link, recipe text, or photos or a PDF already sent), stop one, try one again, remove a settled one. A start from a form
// carries the household that form opened in. `createJob` answers
// in-band: a new or joined job, a recipe the Library already has, or a refusal (paused platform,
// daily limit); refusals become failures with the backend's own calm sentence.
import type { z } from "zod"
import type { ActionHandler, Done } from "@/actions"
import { api, type Id, type OptimisticLocalStore } from "@/backend"
import { createJobResultSchema } from "@/backend/schemas/library"
import type { importIntoHouseholdInput, importJobInput } from "../inputs"

const visible = api.importJobs.getVisibleJobs
type Row = Record<string, unknown> & { _id?: unknown }

function editJobs(store: OptimisticLocalStore, edit: (rows: Row[]) => Row[]) {
	for (const { args, value } of store.getAllQueries(visible)) {
		if (!Array.isArray(value)) continue
		store.setQuery(visible, args, edit(value as Row[]))
	}
}

/** Buna's own catalog: its recipes are copied as they are, with nothing to import or review. */
const fromCatalog = (url?: string) =>
	Boolean(url && /^https:\/\/(www\.)?heybuna\.com\/catalog\/./.test(url))

const asJob = (id: string) => id as Id<"importJobs">

/** import_recipe (an agent: the current household) and import_into_household (the sheet's). */
export const start: ActionHandler<z.output<typeof importIntoHouseholdInput>> = {
	async run(ctx, input): Promise<Done> {
		// Only the sheet sends files; import_recipe's fields have none.
		const files =
			("attachmentSessionIds" in input ? input.attachmentSessionIds : undefined)?.map(
				(id) => id as Id<"importUploadSessions">,
			) ?? []
		const raw = await ctx.backend.mutation(api.importJobs.createJob, {
			// The household the form named when it opened, never whichever is current at submit.
			...(input.householdId ? { householdId: input.householdId } : {}),
			url: input.url,
			preExtractedText: input.preExtractedText,
			...(files.length
				? { attachmentSessionIds: files, intakeContext: "attachment" as const }
				: input.url
					? {}
					: { intakeContext: "manual_text" as const }),
		})
		const result = createJobResultSchema.safeParse(raw)
		if (!result.success) return { ok: true, summary: "Importing" }
		const answer = result.data
		if (answer.outcome === "exists")
			return {
				ok: true,
				summary: "Already in your library",
				data: { outcome: "exists", recipeId: answer.recipeId, slug: answer.slug ?? null },
			}
		if (answer.outcome === "paused" || answer.outcome === "rate_limited")
			return { ok: false, code: answer.code, message: answer.message }
		return {
			ok: true,
			summary: fromCatalog(input.url) ? "Saving to your library" : "Importing the recipe",
			data: { outcome: String(answer.outcome), jobId: String(answer.jobId) },
		}
	},
}

export const cancel: ActionHandler<z.output<typeof importJobInput>> = {
	async run(ctx, input) {
		await ctx.backend.mutation(
			api.importJobs.cancelJob,
			{ jobId: asJob(input.jobId) },
			{
				// A stopped job moves to Done, where it stays for a week.
				optimisticUpdate: (store, args) =>
					editJobs(store, (rows) =>
						rows.map((row) =>
							row._id === args.jobId ? { ...row, status: "cancelled", settledAt: Date.now() } : row,
						),
					),
			},
		)
		return { ok: true, summary: "Stopped" }
	},
}

export const remove: ActionHandler<z.output<typeof importJobInput>> = {
	async run(ctx, input) {
		await ctx.backend.mutation(
			api.importJobs.removeJob,
			{ jobId: asJob(input.jobId) },
			{
				optimisticUpdate: (store, args) =>
					editJobs(store, (rows) => rows.filter((row) => row._id !== args.jobId)),
			},
		)
		return { ok: true, summary: "Removed" }
	},
}

export const retry: ActionHandler<z.output<typeof importJobInput>> = {
	async run(ctx, input) {
		const raw = (await ctx.backend.mutation(
			api.importJobs.retryJob,
			{ jobId: asJob(input.jobId) },
			{
				optimisticUpdate: (store, args) =>
					editJobs(store, (rows) =>
						rows.map((row) =>
							row._id === args.jobId
								? { ...row, status: "pending", error: undefined, failureKind: undefined }
								: row,
						),
					),
			},
		)) as { outcome?: unknown; code?: unknown; message?: unknown }
		if (raw?.outcome === "paused" || raw?.outcome === "rate_limited")
			return {
				ok: false,
				code: String(raw.code ?? raw.outcome),
				message: typeof raw.message === "string" ? raw.message : "Try again later.",
			}
		return { ok: true, summary: "Trying again" }
	},
}
