// save_import: reads the job's extraction, applies the person's edits (review.ts) and saves it with
// `importJobs:saveImportedRecipe`. Saving an already saved job answers with the same recipe, so a
// retry after a lost answer never makes a second one.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api, type Id } from "@/backend"
import type { saveImportInput } from "../inputs"
import { readImportReview } from "../reads"
import { editedData } from "../review"

type Input = z.output<typeof saveImportInput>

const handler: ActionHandler<Input> = {
	async run(ctx, input) {
		const jobId = input.jobId as Id<"importJobs">
		// The household the review opened in: a switch in another tab never moves the save.
		const scope = input.householdId ? { householdId: input.householdId } : {}
		const review = readImportReview(
			await ctx.backend.query(api.importJobs.getJob, { jobId, ...scope }),
		)
		if (review.status === "saved") return { ok: true, summary: "Recipe saved to your library" }
		if (review.status !== "review" || !review.extracted)
			return {
				ok: false,
				code: "not_ready",
				message: "This import isn't ready to save yet.",
			}
		const data = editedData(review.extracted, { ...input, servings: input.servings ?? null })
		const raw = (await ctx.backend.mutation(api.importJobs.saveImportedRecipe, {
			jobId,
			...scope,
			// The extraction's own fields ride through unchanged (validated by the backend).
			editedData: data as never,
		})) as { recipeId?: unknown; slug?: unknown }
		return {
			ok: true,
			summary: "Recipe saved to your library",
			data: {
				recipeId: typeof raw?.recipeId === "string" ? raw.recipeId : null,
				slug: typeof raw?.slug === "string" ? raw.slug : null,
			},
		}
	},
}

export default handler
