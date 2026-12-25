// The review's draft: the person's edits over the extraction, whether anything changed, and Save.
// Save runs `save_import` for the household the review opened in, then closes; after a switch to
// another household elsewhere it refuses in words instead and keeps every edit.
import { type RefObject, useMemo, useState } from "react"
import { useRunAction } from "@/actions"
import type { ImportReview } from "../reads"
import { draftFromExtraction, draftProblem, type Extraction, keptLines } from "../review"
import type { ImportDraft } from "../types"
import { householdField, type OpenedHousehold } from "./opened-household"

export interface ReviewDraftOptions {
	review: Omit<ImportReview, "extracted"> & { extracted: Extraction }
	household: OpenedHousehold
	onClose(): void
	onSaved?(saved: { recipeId: string; slug: string | null }): void
	/** True from Save until the backend refuses: the job may turn "saved" under the editor. */
	savingRef?: RefObject<boolean>
}

const movedLine = ({ from, to }: { from: string; to: string }) =>
	`You switched to ${to} in another tab, so this wasn't saved. Switch back to ${from} to save it.`

export function useReviewDraft(options: ReviewDraftOptions) {
	const { review, household, onClose, onSaved, savingRef } = options
	const initial = useMemo(() => draftFromExtraction(review.extracted), [review.extracted])
	const [draft, setDraft] = useState<ImportDraft>(initial)
	const [refusal, setRefusal] = useState<string | null>(null)
	const save = useRunAction("save_import")
	const problem = draftProblem(draft)
	const onSave = async () => {
		if (problem || save.pending) return
		if (household.moved) return setRefusal(movedLine(household.moved))
		setRefusal(null)
		const ingredients = keptLines(draft.ingredients)
		const steps = keptLines(draft.steps)
		if (savingRef) savingRef.current = true
		const result = await save.run({
			jobId: review.jobId,
			...householdField(household),
			title: draft.title.trim(),
			...(draft.servings ? { servings: draft.servings } : {}),
			ingredients: ingredients.map((line) => line.text),
			ingredientOrigins: ingredients.map((line) => line.from),
			steps: steps.map((line) => line.text),
			stepOrigins: steps.map((line) => line.from),
		})
		if (!result.ok) {
			if (savingRef) savingRef.current = false
			return
		}
		const data = (result.data ?? {}) as { recipeId?: string; slug?: string | null }
		if (data.recipeId) onSaved?.({ recipeId: data.recipeId, slug: data.slug ?? null })
		onClose()
	}
	return {
		draft,
		set: (patch: Partial<ImportDraft>) => setDraft((current) => ({ ...current, ...patch })),
		edited: JSON.stringify(draft) !== JSON.stringify(initial),
		problem,
		refusal,
		saving: save.pending,
		onSave,
	}
}
